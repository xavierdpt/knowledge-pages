#!/usr/bin/env node
// Render the knowledge tree into the static site served from docs/ by GitHub Pages.
//
//   node scripts/build-site.js [-o docs]
//
// GitHub Pages serves files and nothing else, so everything the site needs is written out here:
//
//   docs/index.html        the root node, with the whole outline for navigation
//   docs/n/<id>.html       one pre-rendered page per other node (works with JavaScript off,
//                          and is what a crawler or a shared link sees)
//   docs/data/tree.json    the outline: ids, titles, child ids
//   docs/data/n/<id>.json  one node's content and its links, fetched on demand by the app
//   docs/app/              the React viewer (built separately by `npm run build:app`), which
//                          loads tree.json once and then a node's JSON as it is opened
//   docs/style.css, sitemap.xml, .nojekyll
//
// Tags are deliberately **not** published. They are the keyword-matching index that Claude uses
// to find where content belongs (see CLAUDE.md); they are not navigation for a reader, so they
// stay in the database and never reach docs/.
//
// Export only: the database is the source of truth and nothing here writes back to it. The
// output is deterministic, so rebuilding without changing the tree leaves docs/ byte-identical
// and produces no git diff.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { KnowledgeTree } from '../server/db.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SITE_TITLE = 'Knowledge Pages';
const SITE_TAGLINE = 'A tree of notes, grown one node at a time.';
// Absolute URLs are needed for the canonical link, Open Graph and the sitemap.
const BASE_URL = 'https://xavierdpt.github.io/knowledge-pages/';
const AUTHOR = { '@type': 'Person', name: 'Xavier Dupont', url: 'https://xavierdpt.github.io/' };
const REPO_URL = 'https://github.com/xavierdpt/knowledge-pages';
const NOTE = `Written with the help of an AI, checked against package sources, and read by a human `
  + `before publication — <a href="${REPO_URL}/issues">feedback is welcome</a>.`;

const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

marked.setOptions({ gfm: true, breaks: false });

// ---------------------------------------------------------------- page shell

const PAGE = ({ title, headTitle, description, url, ogType, jsonld, root, body, footer }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(headTitle || title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${esc(SITE_TITLE)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...jsonld }).replace(/<\//g, '<\\/')}</script>
<link rel="stylesheet" href="${root}style.css">
</head>
<body>
<header class="site">
  <a class="brand" href="${root}">${esc(SITE_TITLE)}</a>
  <a class="app-link" href="${root}app/">Browse the tree &rarr;</a>
</header>
<main>
${body}
</main>
<footer>
  <p>${footer}</p>
  <p class="note">${NOTE}</p>
</footer>
</body>
</html>
`;

const STYLE = `:root {
  --bg: #fbfaf7;
  --fg: #1d1c1a;
  --muted: #6a675f;
  --rule: #e2ded4;
  --accent: #8a3324;
  --code-bg: #f1eee6;
  --card-bg: #ffffff;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #16171a;
    --fg: #e6e4df;
    --muted: #9b978c;
    --rule: #2e3035;
    --accent: #e4926f;
    --code-bg: #212327;
    --card-bg: #1c1e22;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font: 17px/1.65 Georgia, "Iowan Old Style", "Times New Roman", serif;
  -webkit-text-size-adjust: 100%;
}
header.site {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: .4em 1em;
  border-bottom: 1px solid var(--rule);
  padding: 18px 16px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 14px;
}
header.site .brand {
  letter-spacing: .08em;
  text-transform: uppercase;
  color: var(--muted);
  text-decoration: none;
}
header.site .brand:hover { color: var(--accent); }
header.site .app-link { color: var(--accent); text-decoration: none; font-size: 13px; }
header.site .app-link:hover { text-decoration: underline; }
main {
  max-width: 42rem;
  margin: 0 auto;
  padding: 40px 16px 64px;
}
h1 { font-size: 2rem; line-height: 1.2; margin: 0 0 .4em; }
h2 { font-size: 1.25rem; margin-top: 2.2em; border-bottom: 1px solid var(--rule); padding-bottom: .2em; }
h3 { font-size: 1.05rem; margin-top: 1.8em; }
a { color: var(--accent); }
p.tagline { color: var(--muted); font-style: italic; margin-top: 0; }
nav.crumbs {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: .8rem;
  color: var(--muted);
  margin-bottom: 1.6em;
}
nav.crumbs a { text-decoration: none; }
nav.crumbs a:hover { text-decoration: underline; }
nav.crumbs .sep { padding: 0 .4em; }
.outline { list-style: none; padding-left: 0; margin: 0; }
.outline ul { list-style: none; margin: .3em 0 .3em 0; padding-left: 1.1em; border-left: 1px solid var(--rule); }
.outline li { margin: .25em 0; }
.outline a { text-decoration: none; }
.outline a:hover { text-decoration: underline; }
section.children, section.links { margin-top: 2.6em; }
section.children h2, section.links h2 { font-size: 1.05rem; }
ul.cards { list-style: none; padding: 0; margin: 1em 0 0; }
ul.cards li {
  border: 1px solid var(--rule);
  border-radius: 8px;
  background: var(--card-bg);
  padding: .8em 1em;
  margin-bottom: .8em;
}
ul.cards a { font-size: 1.05rem; text-decoration: none; font-weight: 600; }
ul.cards a:hover { text-decoration: underline; }
ul.cards p.note { margin: .4em 0 0; font-size: .9rem; color: var(--muted); }
pre, code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
code { background: var(--code-bg); padding: .1em .35em; border-radius: 3px; font-size: .85em; }
pre {
  background: var(--code-bg);
  padding: 14px 16px;
  border-radius: 6px;
  overflow-x: auto;
  font-size: .82rem;
  line-height: 1.5;
}
pre code { background: none; padding: 0; font-size: inherit; }
blockquote {
  margin: 1.4em 0;
  padding: .2em 0 .2em 1.1em;
  border-left: 3px solid var(--rule);
  color: var(--muted);
}
table { border-collapse: collapse; width: 100%; font-size: .9rem; }
th, td { border: 1px solid var(--rule); padding: .4em .6em; text-align: left; }
hr { border: 0; border-top: 1px solid var(--rule); margin: 2.5em 0; }
footer {
  border-top: 1px solid var(--rule);
  padding: 20px 16px 48px;
  text-align: center;
}
footer p {
  max-width: 42rem;
  margin: 0 auto;
  font-size: .8rem;
  color: var(--muted);
}
footer p.note { margin-top: .8em; font-size: .75rem; }
.nav { margin-top: 3em; font-size: .9rem; }
`;

// ---------------------------------------------------------------- helpers

/** Where a node's page lives, relative to the site root. The root node is the site index. */
const pagePath = (id, rootId) => (id === rootId ? 'index.html' : `n/${id}.html`);
const pageUrl = (id, rootId) => BASE_URL + (id === rootId ? '' : `n/${id}.html`);

/** A node's first sentence or so, flattened to plain text, for meta descriptions. */
function describe(node) {
  const text = node.content
    .replace(/^---[\s\S]*?---/, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+.*$/gm, ' ')
    .replace(/[*_`>#|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return `${node.title} — ${SITE_TITLE}.`;
  const cut = text.slice(0, 300);
  const stop = cut.lastIndexOf('. ');
  return (stop > 80 ? cut.slice(0, stop + 1) : cut).trim();
}

/** The nested outline as a <ul>, linking every node to its page. */
function outlineHtml(outline, rootId, root, currentId) {
  const render = (n) => {
    const href = root + pagePath(n.id, rootId);
    const label = n.id === currentId
      ? `<strong>${esc(n.title)}</strong>`
      : `<a href="${href}">${esc(n.title)}</a>`;
    const kids = n.children?.length
      ? `\n<ul>\n${n.children.map((c) => render(c)).join('\n')}\n</ul>`
      : '';
    return `<li>${label}${kids}</li>`;
  };
  return `<ul class="outline">\n${render(outline)}\n</ul>`;
}

function crumbs(pathNodes, rootId, root) {
  // The last entry is the page itself: shown, not linked.
  const parts = pathNodes.map((p, i) => (i === pathNodes.length - 1
    ? `<span aria-current="page">${esc(p.title)}</span>`
    : `<a href="${root}${pagePath(p.id, rootId)}">${esc(p.title)}</a>`));
  return parts.length > 1
    ? `<nav class="crumbs">${parts.join('<span class="sep">&rsaquo;</span>')}</nav>\n`
    : '';
}

function cards(items, rootId, root) {
  const li = items.map((it) => `  <li><a href="${root}${pagePath(it.id, rootId)}">${esc(it.title)}</a>`
    + (it.note ? `\n    <p class="note">${esc(it.note)}</p>` : '')
    + '</li>').join('\n');
  return `<ul class="cards">\n${li}\n</ul>`;
}

function sitemap(urls) {
  const items = urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n'
    + `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`;
}

// ---------------------------------------------------------------- build

/** Strip the outline down to what the site publishes: ids, titles, children. No tags. */
function publicOutline(node) {
  return {
    id: node.id,
    title: node.title,
    children: (node.children ?? []).map(publicOutline),
  };
}

export function buildSite(kt, out) {
  const root = kt.root();
  if (!root) throw new Error('the tree is empty: create the root node before building the site');
  const outline = publicOutline(kt.getTree());

  const ids = [];
  (function collect(n) { ids.push(n.id); n.children.forEach(collect); })(outline);

  // Rebuild from scratch, so a deleted node's page cannot survive in docs/. The app/ folder is
  // built by Vite in a separate step, so it is preserved.
  const app = path.join(out, 'app');
  const appKeep = fs.existsSync(app) ? fs.mkdtempSync(path.join(os.tmpdir(), 'kp-app-')) : null;
  if (appKeep) fs.cpSync(app, appKeep, { recursive: true });
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'n'), { recursive: true });
  fs.mkdirSync(path.join(out, 'data', 'n'), { recursive: true });
  if (appKeep) {
    fs.cpSync(appKeep, app, { recursive: true });
    fs.rmSync(appKeep, { recursive: true, force: true });
  }

  for (const id of ids) {
    const node = kt.getNode(id);
    const isRoot = id === root.id;
    const rel = isRoot ? './' : '../';
    const url = pageUrl(id, root.id);
    const description = describe(node);

    // ---- the page a reader (or a crawler) gets without JavaScript
    const parts = [];
    parts.push(crumbs(node.path, root.id, rel));
    parts.push(`<article>\n<h1>${esc(node.title)}</h1>\n${marked.parse(node.content || '')}</article>\n`);
    if (isRoot) {
      parts.push(`<p class="tagline">${esc(SITE_TAGLINE)}</p>\n`);
      parts.push(`<section class="children">\n<h2>The whole tree</h2>\n${outlineHtml(outline, root.id, rel, id)}\n</section>\n`);
    } else if (node.children.length) {
      parts.push(`<section class="children">\n<h2>Inside this node</h2>\n${cards(node.children, root.id, rel)}\n</section>\n`);
    }
    const related = [
      ...node.links_out.map((l) => ({ ...l, note: l.note })),
      ...node.links_in.filter((l) => !node.links_out.some((o) => o.id === l.id)).map((l) => ({ ...l, note: l.note })),
    ];
    if (related.length) {
      parts.push(`<section class="links">\n<h2>Related</h2>\n${cards(related, root.id, rel)}\n</section>\n`);
    }
    if (!isRoot) parts.push(`<p class="nav"><a href="${rel}">&larr; ${esc(root.title)}</a></p>\n`);

    fs.writeFileSync(path.join(out, pagePath(id, root.id)), PAGE({
      title: node.title,
      headTitle: isRoot ? SITE_TITLE : `${node.title} – ${SITE_TITLE}`,
      description,
      url,
      ogType: isRoot ? 'website' : 'article',
      jsonld: isRoot
        ? { '@type': 'WebSite', name: SITE_TITLE, description: SITE_TAGLINE, url: BASE_URL, author: AUTHOR }
        : {
          '@type': 'Article',
          headline: node.title,
          description,
          url,
          author: AUTHOR,
          isPartOf: { '@type': 'WebSite', name: SITE_TITLE, url: BASE_URL },
        },
      root: rel,
      body: parts.join('\n'),
      footer: isRoot ? `${ids.length} nodes.` : `Node ${id} of ${esc(SITE_TITLE)}.`,
    }), 'utf8');

    // ---- the JSON the React app fetches when this node is opened. Markdown, not HTML: the app
    // renders it with the same marked settings, so both views show the same thing.
    fs.writeFileSync(path.join(out, 'data', 'n', `${id}.json`), `${JSON.stringify({
      id,
      title: node.title,
      path: node.path,
      content: node.content,
      children: node.children.map((c) => ({ id: c.id, title: c.title, child_count: c.child_count })),
      links_out: node.links_out.map((l) => ({ id: l.id, title: l.title, note: l.note })),
      links_in: node.links_in.map((l) => ({ id: l.id, title: l.title, note: l.note })),
      updated_at: node.updated_at,
    }, null, 2)}\n`, 'utf8');
  }

  fs.writeFileSync(path.join(out, 'data', 'tree.json'), `${JSON.stringify({
    site: { title: SITE_TITLE, tagline: SITE_TAGLINE, repo: REPO_URL },
    root_id: root.id,
    nodes: ids.length,
    outline,
  }, null, 2)}\n`, 'utf8');

  fs.writeFileSync(path.join(out, 'style.css'), STYLE, 'utf8');
  fs.writeFileSync(path.join(out, 'sitemap.xml'), sitemap(ids.map((id) => pageUrl(id, root.id))), 'utf8');
  // Without this, Pages hands the tree to Jekyll, which skips files it does not like.
  fs.writeFileSync(path.join(out, '.nojekyll'), '', 'utf8');

  return { out, nodes: ids.length, root_id: root.id };
}

// ---------------------------------------------------------------- CLI

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let out = path.join(ROOT, 'docs');
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-o' || args[i] === '--out') out = path.resolve(args[++i]);
    else {
      console.error(`unknown argument: ${args[i]}. Usage: node scripts/build-site.js [-o docs]`);
      process.exit(1);
    }
  }
  const kt = new KnowledgeTree();
  try {
    const r = buildSite(kt, out);
    const problems = kt.check();
    console.log(`built ${r.nodes} node pages into ${r.out}`);
    if (problems.length) {
      console.error(problems.join('\n'));
      process.exitCode = 1;
    }
  } catch (e) {
    console.error(`${e.code || 'ERROR'}: ${e.message}`);
    process.exitCode = 1;
  } finally {
    kt.close();
  }
}
