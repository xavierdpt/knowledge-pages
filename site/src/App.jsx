import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

// The published viewer. GitHub Pages serves files only, so there is no API: the outline comes
// from data/tree.json once, and a node's content from data/n/<id>.json the first time that node
// is opened. Tags are not published (they are Claude's keyword index, not navigation), and there
// is no search.
//
// The pre-rendered pages under n/<id>.html are the canonical ones; this viewer is the
// interactive way through the same data. Both render the content with marked, so they agree.

marked.setOptions({ gfm: true, breaks: false });
const md = (text) => ({ __html: DOMPurify.sanitize(marked.parse(text || '')) });

// The app is served from <site>/app/, the data from <site>/data/.
const DATA = '../data';
const pageHref = (id, rootId) => (id === rootId ? '../' : `../n/${id}.html`);

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

function Outline({ node, currentId, onOpen, open, toggle }) {
  const isOpen = open.has(node.id);
  const hasKids = node.children?.length > 0;
  return (
    <li>
      <div className={`row${node.id === currentId ? ' current' : ''}`}>
        <button className="twisty" onClick={() => toggle(node.id)} disabled={!hasKids}
          aria-label={isOpen ? 'collapse' : 'expand'}>
          {hasKids ? (isOpen ? '▾' : '▸') : '·'}
        </button>
        <button className="title" onClick={() => onOpen(node.id)}>{node.title}</button>
      </div>
      {isOpen && hasKids && (
        <ul>{node.children.map((c) => (
          <Outline key={c.id} node={c} currentId={currentId} onOpen={onOpen} open={open} toggle={toggle} />
        ))}</ul>
      )}
    </li>
  );
}

function Cards({ items, rootId, onOpen }) {
  return (
    <ul className="cards">
      {items.map((it) => (
        <li key={it.id}>
          <a href={pageHref(it.id, rootId)}
            onClick={(e) => { e.preventDefault(); onOpen(it.id); }}>{it.title}</a>
          {it.note ? <p className="note">{it.note}</p> : null}
        </li>
      ))}
    </ul>
  );
}

export default function App() {
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  const [node, setNode] = useState(null);
  const [loading, setLoading] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [open, setOpen] = useState(new Set());
  const cache = useRef(new Map());

  // The id in the hash is the deep link: #12. Empty hash means the root.
  const hashId = () => {
    const n = Number(window.location.hash.replace(/^#/, ''));
    return Number.isInteger(n) && n > 0 ? n : null;
  };

  useEffect(() => {
    getJson(`${DATA}/tree.json`).then(setMeta).catch((e) => setError(e.message));
  }, []);

  const load = useCallback(async (id) => {
    if (cache.current.has(id)) { setNode(cache.current.get(id)); return; }
    setLoading(true);
    try {
      const n = await getJson(`${DATA}/n/${id}.json`);
      cache.current.set(id, n);
      setNode(n);
      setError(null);
    } catch (e) {
      setError(`could not load node ${id}: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  // Follow the hash, so Back and a pasted link both work.
  useEffect(() => {
    if (!meta) return;
    const go = () => {
      const id = hashId() ?? meta.root_id;
      setCurrentId(id);
      load(id);
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, [meta, load]);

  // Unfold the outline down to the open node.
  useEffect(() => {
    if (!node) return;
    setOpen((prev) => {
      const next = new Set(prev);
      for (const p of node.path) next.add(p.id);
      return next;
    });
  }, [node]);

  const onOpen = useCallback((id) => {
    if (id === hashId() || (meta && id === meta.root_id && !window.location.hash)) load(id);
    window.location.hash = String(id);
  }, [load, meta]);

  const toggle = useCallback((id) => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  }), []);

  const related = useMemo(() => {
    if (!node) return [];
    const out = node.links_out ?? [];
    const seen = new Set(out.map((l) => l.id));
    return [...out, ...(node.links_in ?? []).filter((l) => !seen.has(l.id))];
  }, [node]);

  if (error && !meta) return <p className="error">Could not load the tree: {error}</p>;
  if (!meta) return <p className="muted">Loading…</p>;

  const rootId = meta.root_id;
  return (
    <>
      <header className="site">
        <a className="brand" href="../">{meta.site?.title ?? 'Knowledge Pages'}</a>
        {node ? <a className="perma" href={pageHref(node.id, rootId)}>Page for this node &rarr;</a> : null}
      </header>
      <div className="layout">
        <aside>
          <nav className="outline">
            <ul>
              <Outline node={meta.outline} currentId={currentId} onOpen={onOpen} open={open} toggle={toggle} />
            </ul>
          </nav>
        </aside>
        <main>
          {error ? <p className="error">{error}</p> : null}
          {loading && !node ? <p className="muted">Loading…</p> : null}
          {node ? (
            <article>
              {node.path.length > 1 ? (
                <nav className="crumbs">
                  {node.path.map((p, i) => (
                    <React.Fragment key={p.id}>
                      {i > 0 ? <span className="sep">&rsaquo;</span> : null}
                      {i === node.path.length - 1
                        ? <span aria-current="page">{p.title}</span>
                        : <a href={pageHref(p.id, rootId)}
                            onClick={(e) => { e.preventDefault(); onOpen(p.id); }}>{p.title}</a>}
                    </React.Fragment>
                  ))}
                </nav>
              ) : null}
              <h1>{node.title}</h1>
              <div className="content" dangerouslySetInnerHTML={md(node.content)} />
              {node.children?.length ? (
                <section>
                  <h2>Inside this node</h2>
                  <Cards items={node.children} rootId={rootId} onOpen={onOpen} />
                </section>
              ) : null}
              {related.length ? (
                <section>
                  <h2>Related</h2>
                  <Cards items={related} rootId={rootId} onOpen={onOpen} />
                </section>
              ) : null}
            </article>
          ) : null}
        </main>
      </div>
    </>
  );
}
