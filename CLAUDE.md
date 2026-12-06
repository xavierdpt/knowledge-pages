# Knowledge Pages

A tree of knowledge nodes, indexed by tags, stored in SQLite (`data/knowledge.db`), and published
as a static site in `docs/` that GitHub Pages serves at
<https://xavierdpt.github.io/knowledge-pages/>.

You (Claude) add and reorganise content through the `knowledge-tree` MCP tools, or the `kt`
command line, following the rules and workflows below. Then you rebuild `docs/` and commit it, so
the site matches the tree. The local web viewer is read-only, and nothing writes back into the
tree from `docs/`: the database is the source of truth.

How the project is built and run is in `README.md`. How node content is written is in
`WRITING-STYLE.md` — read it before writing or revising a node.

## What is committed, and what the parts are for

| path | committed | what it is |
|---|---|---|
| `data/knowledge.db` | **yes** | the tree itself: the source of truth. Its `-wal`/`-shm` sidecars are not committed |
| `docs/` | **yes** | the published site, written by `npm run site`. Generated: never edit by hand |
| `src/` | no | upstream package sources fetched with `apt source`, for checking facts |
| `data/reference/` | **yes** | material collected from `src/` by a script in `scripts/`, kept so it outlives the fetched sources. Regenerated, not edited by hand |
| `data/edit/`, `data/snapshots/` | no | working folders of the editing session and the snapshots |

The database is a binary file, so a content change shows nothing useful in its diff. The readable
diff of a change is in `docs/` — the rendered page and the node's JSON — which is one reason the
site is committed rather than built by a workflow.

## Rules of the tree

All rules are enforced by the database, so the tools cannot bypass them. **Never write to the
database with raw SQL**: go through the MCP tools or `kt`.

| rule | limit | error code when violated |
|---|---|---|
| Each node has **exactly one parent**; there is a single root | — | `ROOT_EXISTS` |
| A node has **between 1 and 10 tags** (normalized to lowercase kebab-case) | 1–10 | `INVALID_TAGS` |
| A node has **at most 5 child nodes** | 5 | `PARENT_FULL` |
| Node **content is at most 24576 characters** | 24576 | `CONTENT_TOO_LARGE` |
| A node can **link to any node that is not one of its ancestors** (nor itself); moves and splits that would turn a link target into an ancestor are refused | — | `INVALID_LINK` |
| A split must **reduce** the number of children of the split node | — | `INVALID_SPLIT` |
| Only leaf nodes can be deleted; the root cannot be moved | — | `HAS_CHILDREN`, `INVALID_MOVE` |
| A node is retired only into a node outside its own subtree, with room for its children; the root cannot be retired | 5 | `INVALID_RETIRE`, `PARENT_FULL` |

The content limit is 24576 characters — three times the 8192 of `knowledge-tree-base`. The limit
is part of the `nodes` table's own SQL, and `server/db.js` rewrites it in the stored schema when
`MAX_CONTENT` in `server/limits.js` changes, so changing the constant is enough. Lowering it below
the longest existing node is refused.

On an empty tree, the first node created (`kt_create_node` without `parent_id`) becomes the root.

## Tags are private

Tags are the keyword-matching index: they are how you find where new content belongs, and how you
find a node again later. They are **not** navigation for a reader, and they are **not published**
— `scripts/build-site.js` leaves them out of `docs/` entirely, pages and JSON alike. So tag
freely and for retrieval, in the vocabulary that makes the tree findable, without thinking about
how a tag would read on the site. A reader navigates by the outline, the breadcrumb path and the
links.

## Stick to what is asked for

Write exactly what the user asks for, nothing more. When asked to add an item, a line or a
sentence, add only that: no figures, details, assessments or follow-ups ("to discuss", "to
decide") that were not requested, even when the tree holds them. If the request is unclear, ask
instead of filling the gap.

Work from the knowledge already in the tree, from the sources described below, and from what the
user provides. Do not search the web, and do not write or run test programs, scripts or probes to
check or extend the content, unless the user explicitly asks for it, or confirms it when you
propose it.

## Ground the content in the sources

Where a node is about a packaged program, the content is checked against that package's own
source, not written from memory. `src/` holds the unpacked upstream sources of the packages the
tree talks about, each as the Ubuntu source package plus its extracted tree.

- `ls src/` is the source of truth for what is there; it is not inventoried in this file and is
  not kept up to date here.
- When you need to check something in a package that isn't there yet — including packages a node
  only touches in passing, not just the one it is about — fetch it with `apt source <package>`
  from inside `src/` at that moment, rather than falling back on memory.
- Check option names, error messages, exit codes, defaults and behaviour against the real
  documentation and source. When a node asserts something concrete about a tool, grep `src/` for
  it first.
- Why a feature exists is as checkable as an error message: ground it in the man page, the
  changelog or the source. Inventing a plausible-sounding rationale is the same error as
  inventing a plausible-sounding flag.
- `src/` is read-only reference material and is gitignored. Never edit it, and don't let its
  files show up in node content.

Where no package applies — a concept, a protocol, something the user told you — say where the
fact comes from, as `WRITING-STYLE.md` requires under "Sources and certainty".

## Reporting what you changed

After any change to the tree, list **every node you created, edited, moved, split or retired**,
each with its **full path** from the root and its id, so that the user can find it. Write the
titles from the root separated by ` > `, e.g. `Git > The object store > Loose objects (id 7)`.
`kt_get_node` gives the path as a list of `{id, title}`; `kt_find_nodes_by_tags` gives it already
joined with ` > `. For a retired node, give the path of the node it was retired into; for a move,
the new path. Give the published URL of each node you changed as well: `n/<id>.html` under the
site, or the site root for the root node.

## Adding content: the mandatory workflow

1. **Generate candidate tags.** You produce 3–10 lowercase kebab-case tags for the new content.
   Call `kt_list_tags` first and **reuse existing tags** wherever they fit, so the content can be
   found again.
2. **Find nodes with matching tags** with `kt_find_nodes_by_tags` (try `partial: true` too; add
   `kt_search_text` for words that are not tags).
3. **Examine the content of those nodes** with `kt_get_node`. Then decide:
   - the content is already there → stop, or improve that node with `kt_update_node`;
   - it extends a node → update it, or add it as a child of it;
   - it is new → create it under the most specific relevant parent.
4. **Respect the limits before writing**:
   - content over 24576 characters → split it yourself: keep a summary in one node and put the
     details in child nodes;
   - the target parent has 5 children (`free_child_slots` is 0 in `kt_get_node`) → **split the
     parent first** (see "Splitting a full node"), then create the node under the right group.
5. **Link** the new node to related, non-ancestor nodes found in step 2 (`links` on create, or
   `kt_add_link`), with a short `note` saying why. The site renders these as the page's "Related"
   section, so the note is read by a reader, not only by you.
6. Run `kt_check` after large changes; it must return no problems.
7. **Rebuild and commit the site** (see "Publishing").

**Possible improvements** (changes not decided yet) go under the "possible improvements" hub of
the node they improve, e.g. "Full-text search: possible improvements" under "Full-text search".
Several improvements close in subject can share one subnode. Each improvement is **a single
paragraph**: what to change, why, the gain, what to check before deciding. Evidence, measurements
and mechanisms go into the documentation nodes (add them there if missing), and the improvement
links to them.

## Story nodes

A **story node** is a scenario story: someone doing their job runs into the topic, and the reader
learns it by watching. It is a node like any other — one parent, 1–10 tags, the same content
limit, the same links — and it is written only when the user asks for a story. Where a
documentation node states what a tool does, a story node shows someone using it.

**Where it goes.** A story is a child of the node whose topic it illustrates, chosen as
specifically as the tree allows, never of the root. Several stories about one topic go under a
`<topic>: stories` hub below that node. The 5-child limit applies: if the parent is full, split it
first (see "Splitting a full node"), then create the story under the group it belongs to.

**Title and tags.** The title is written for a reader and describes the story, not the topic — the
page already sits under the topic's node in the breadcrumb. Don't build it on a negation or an
absence ("nobody", "never", "no X can", "does not", "ignores"): stories often turn on something
missing, and titling them after the gap is the easy move, so a shelf of them reads as a tic.
Tag with `story` plus the topic's own tags, reusing the existing vocabulary from `kt_list_tags`,
so a story can be found from the topic and the stories can be listed together.

**What the story owes the reader.** By the end they know two things about the topic: **what
problem it solves** — why it exists, what was painful or impossible without it — and **what it
does**, concretely enough to use. Both come from the scene, not from exposition: the command
someone types, the config they write, the output they get back, what they do with it. A paragraph
explaining the feature is not a substitute for a scene in which it earns its place; the reason it
exists shows best as what the scene would look like without it — the workaround, the manual step,
the thing that silently went wrong before. "Why does this exist" is a question about the feature,
not about the local setup: who chose this host, this vendor or this directory layout is background
at most.

**Shape.** No prescribed shape — no required section, heading, bullet list or running order. The
opening still carries the main point (it is the page's meta description), so it sets up the
situation: who, where, what just went wrong or needs doing. Vary the angle between stories rather
than reaching for the structure of the last one: first day versus tenth year, the person who
caused it versus the person who found it, real time versus reconstructed afterwards, the
sysadmin's account versus the ticket the user filed.

**Prose rules.** `WRITING-STYLE.md` Part 1 applies in full and wins, and a story is where those
tics surface: the summarising epigram as the last line, the wry aside hung off a fact, the init
script that "wants" its arguments, the compressed "without it you'd be back to ..." hypothetical,
headings named after their function. Part 2's node shape bends where it collides with them.

**Grounding.** The invented part is the scene — the host, the people, the ticket. Everything the
topic itself does is checked against the sources like any other node (see "Ground the content in
the sources"): option names, error messages, exit codes, defaults, and why the feature exists.
Output a tool prints is either real and labelled as such or clearly marked as made up, as
`WRITING-STYLE.md` requires under "Tables, lists, examples". Inventing a plausible-sounding
rationale is the same error as inventing a plausible-sounding flag.

**Links.** Link the story to the documentation nodes whose facts the scene uses, with a `note`
saying which part of the story rests on them. The reader arrives at the story from the site's
"Related" section, so a story that illustrates a node and does not link to it is unreachable from
it.

**Don't read the other stories.** Step 3 of the workflow above has you read the nodes your tags
matched: read the documentation nodes as usual, and stop at the other story nodes — don't open one
to match the house style, the structure or the closing move. Stories written with the previous one
in context converge on a single narrator, which is invisible from inside one story and obvious
when they are read together. `kt_find_nodes_by_tags` with `tags: ["story"]` lists their titles and
paths without their content, which is what you need to see which topics already have one. If the shape
of a story is unclear, ask.

## Publishing

`docs/` is committed, so every content change is finished by rebuilding it:

```sh
npm run site     # build:site (pages + JSON from the database) then build:app (the React viewer)
```

- `npm run build:site` writes `docs/index.html`, `docs/n/<id>.html`, `docs/data/tree.json`,
  `docs/data/n/<id>.json`, `docs/style.css`, `docs/sitemap.xml` and `docs/.nojekyll`. It rebuilds
  the folder from scratch, so a deleted node's page cannot survive, and it preserves `docs/app/`.
- `npm run build:app` builds the published React viewer (`site/`) into `docs/app/`. It only needs
  re-running when `site/` changes, but `npm run site` does both and is the safe default.
- The output is deterministic: rebuilding without changing the tree produces no git diff. A dirty
  `docs/` after a rebuild means the tree changed and the site had not been rebuilt.
- Check it locally with `npm run serve:site` and <http://127.0.0.1:8080/>. Opening
  `docs/index.html` as a `file://` URL is not enough: the viewer fetches its JSON, which the
  browser refuses across `file://` origins.
- Never edit anything under `docs/` by hand. The next rebuild overwrites it.

**Before committing the database**, make sure no process is holding it open — the local web
server (`npm start`) and other Claude sessions using the MCP server. SQLite runs in WAL mode, and
the newest writes sit in `data/knowledge.db-wal`, which is not committed, until the last
connection closes and checkpoints them into `knowledge.db`. Committing while the server is
running can commit a database that is missing the change you just made. The `kt` CLI and the site
build open and close the database per run, so they leave nothing behind.

Commit the database and the rebuilt `docs/` together, in the same commit: they are two views of
one change, and a commit with only one of them leaves the site disagreeing with the tree.

In commit messages, refer to a node by its id and title (`Add node 7: loose objects`,
`Node 3: tighten the opening`). Commit subjects show up in `git log` and in the git status
snapshot at the start of every session.

## Editing node content: the editing session

To change the content of existing nodes, especially several at once, don't retype whole contents
in `kt_update_node`: use an editing session and edit the files with the file tools.

1. `kt_edit_start`: opens a session and clears the edit folder (`data/edit/`). It is refused
   (`EDIT_SESSION_OPEN`) if the open session has uncommitted edits, unless you pass
   `discard: true`.
2. `kt_edit_dump` with `ids[]`: writes each node's raw content to `<edit folder>/<id>.md` and
   returns the file paths. A file already modified is never overwritten.
3. Read the files, then make targeted edits with the Edit tool. Several files can be edited in
   parallel. Don't create or delete `.md` files in the folder.
4. `kt_edit_status` (optional): shows which files are modified or over 24576 characters.
5. `kt_edit_close`: validates **every** file (≤ 24576 characters, not deleted, no stray files,
   node not changed in the database since it was dumped), writes the modified ones in **one
   transaction**, and clears the folder. On any problem, nothing is written (`EDIT_INVALID` lists
   every problem) and the session stays open: fix the files and close again. `discard: true`
   drops all edits instead.

Only content goes through the session: change titles and tags with `kt_update_node`. All session
state lives in the folder, so the MCP tools and `kt` share the same session.

**Content is always edited by you in an editing session**, reading the text and writing it by
hand: merging two nodes, moving a section from one node to another, rewriting an intro, fixing a
cross-reference. No tool merges, appends or cuts content automatically; the restructuring tools
below only handle structure and links.

## Restructuring: merging, moving sections, snapshots

For reorganisations (several moves, merges or splits at once):

1. **`kt_snapshot`** with a label before each step: a consistent copy of the database in
   `data/snapshots/<label>.db`. Never back up with `cp`: the database runs in WAL mode, and a
   plain copy of `knowledge.db` misses the changes still in `knowledge.db-wal`.
   `kt_list_snapshots` lists them. Snapshots are not committed; a committed database is also a
   restore point, through `git`.
2. **Merging node A into node B**: in an editing session, dump A and B, move A's useful content
   into B by hand, close the session. Then **`kt_retire_node`** `id: A, into: B`: it moves A's
   children under B, re-points A's links to B and deletes A, without touching any content. Run it
   with `dry_run: true` first and read `links_dropped`: links that would become self-links or
   ancestor links (or already exist) are dropped. Re-create the useful ones elsewhere. To dissolve
   a hub, retire it into its parent. Don't use `kt_delete_node` on a node that has links: deleting
   drops its links silently.
3. **Moving a section from node A to node B**: in an editing session, move the text by hand and
   leave a sentence and a link in A. Then **`kt_copy_links`** `from: A, to: B` (`ids` to pick the
   links that served the section, `direction: "in"` for incoming links, `move: true` to remove
   them from A), with `dry_run: true` first.
4. `kt_check` after each step.

A restructuring changes node ids only by deleting them, never by renumbering, so published URLs
stay put — except for a retired or deleted node, whose `n/<id>.html` disappears from the site at
the next rebuild. Nothing redirects it: if the URL mattered, say so to the user.

**Restoring a snapshot** is manual, because no other process may have the database open: stop the
web server and every Claude session using the MCP server, then
`cp data/snapshots/<label>.db data/knowledge.db && rm -f data/knowledge.db-wal data/knowledge.db-shm`,
then `npm run site`. Only on the user's explicit request.

## Splitting a full node

When a parent already has 5 children, restructure it **before** adding the new node:

1. `kt_get_node` on the parent and read its children (and their content if needed).
2. Group the children by theme. Each group becomes a new intermediate node with its own title,
   summary content (≤ 24576) and tags, e.g. 5 children → 2 groups of 3 + 2.
3. Call `kt_split_node` with the groups (and, if useful, a restated `parent` content).
   The parent must end with fewer children than before; ideally leave room for the new node.
4. Create the new node under the parent or under the group it belongs to.

## MCP tools (server `knowledge-tree`)

Every tool returns JSON text; on error it returns `isError` with `CODE: message`. Ids are
integers. The read tools (`kt_list_tags`, `kt_find_nodes_by_tags`, `kt_search_text`,
`kt_get_node`, `kt_get_tree`, `kt_check`, `kt_list_snapshots`, `kt_edit_status`) run without a
permission prompt; the others ask.

| tool | input | returns / effect |
|---|---|---|
| `kt_list_tags` | `prefix?` | `[{tag, count}]`, most used first: the tag vocabulary |
| `kt_find_nodes_by_tags` | `tags[]`, `min_match`=1, `partial`=false, `limit`=20 | node summaries `{id, title, path, tags, child_count, score, matched_tags}`, best first (score = number of candidates matched) |
| `kt_search_text` | `query`, `limit`=20 | full-text hits on title + content, with `snippet` |
| `kt_get_node` | `id`, `include_content`=true | `{id, title, parent_id, path[], tags, content, content_length, max_content, children[], free_child_slots, links_out[], links_in[]}` |
| `kt_get_tree` | `root_id?`, `depth?` | nested outline `{id, title, tags, child_count, children}` |
| `kt_create_node` | `parent_id` (omit only for the root of an empty tree), `title`, `content`, `tags[]`, `links[{to, note?}]` | the new node |
| `kt_update_node` | `id`, `title?`, `content?`, `tags?` (replaces the tag set) | the updated node |
| `kt_split_node` | `id`, `groups[{title, content, tags[], children[ids]}]`, `parent?{title?, content?, tags?}` | `{node, groups}` |
| `kt_move_node` | `id`, `new_parent_id` | the moved node (subtree follows) |
| `kt_add_link` | `from_id`, `to_id`, `note`="" | the link |
| `kt_remove_link` | `from_id`, `to_id` | `{removed: true}` |
| `kt_delete_node` | `id` (leaf only) | `{deleted: id}` (its links are deleted too) |
| `kt_retire_node` | `id`, `into`, `dry_run`=false | `{retired, into, children_moved[], links_moved_out[], links_moved_in[], links_dropped[{was, reason}]}`: children moved under `into`, links re-pointed, node deleted; **no content change**. Refused (`EDIT_SESSION_OPEN`) while `id` is dumped in an open editing session |
| `kt_copy_links` | `from`, `to`, `direction`="out" \| "in", `ids?[]`, `move`=false, `dry_run`=false | `{copied[], skipped[{from_id, to_id, reason}], moved}`: copies `from`'s links to `to` with their notes; **no content change** |
| `kt_snapshot` | `label` | `{file, nodes, links, created_at}`: consistent copy in `data/snapshots/<label>.db`; never overwrites |
| `kt_list_snapshots` | — | `[{label, file, size, modified_at}]` |
| `kt_edit_start` | `discard`=false | `{dir, started}`: opens an editing session, clears the edit folder |
| `kt_edit_dump` | `ids[]` | `[{id, title, file, length}]`: writes `<id>.md` per node |
| `kt_edit_status` | — | `{dir, started_at, nodes[{id, title, file, length, modified, too_large}], unknown_files}` |
| `kt_edit_close` | `discard`=false | `{closed, updated[], unchanged[]}`: validates all files, commits in one transaction, clears the folder |
| `kt_check` | — | `{problems: []}` |

There is no MCP tool for the site: it is a build step, not a tree operation. Run `npm run site`
with Bash.

## Command line: `bin/kt.js`

When the MCP server is not connected, `node bin/kt.js` runs the same operations, against the same
database, without the `kt_` prefix. Output is JSON on stdout; errors go to stderr as
`CODE: message` with exit status 1 (`check` also exits 1 when it finds problems).

- `node bin/kt.js help` lists the operations; `node bin/kt.js help <operation>` shows its options.
- Options are the tool input fields (`--min_match` or `--min-match`).
- Arrays take comma-separated values: `--tags git,objects`; or a JSON array.
- Numbers and booleans are parsed; a bare flag is `true`: `--partial`.
- Object fields and complex input: `--json '{...}'`, `--json @file.json`, or a value of `-` to
  read stdin (handy for long `--content`): `--content @note.md`, `--content -`.

Examples:

```sh
node bin/kt.js find_nodes_by_tags --tags git,objects,refs --min_match 2
node bin/kt.js search_text --query "editing session"
node bin/kt.js get_tree --depth 1
node bin/kt.js create_node --parent_id 1 --title "Loose objects" --tags git,objects --content @note.md
node bin/kt.js split_node --json @split.json   # {"id":2,"groups":[{"title":..,"content":..,"tags":[..],"children":[3,4,5]}]}
node bin/kt.js retire_node --id 15 --into 7 --dry_run
node bin/kt.js check
```
