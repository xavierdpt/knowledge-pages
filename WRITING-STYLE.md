# Writing style

How node content is written. Follow these rules for every node you create or edit.

Two halves, from the two projects this one is built on. **The prose rules** — the tics to avoid,
and why — come from `lifeofasysadmin`, where they were collected one at a time from prose that had
already gone wrong. **The node shape** — the structure of a node, its opening, its sections and
its cross-references — comes from `knowledge-tree-base`.

**The prose rules come first and they win.** Where a node-shape rule would have you write a
sentence the prose rules forbid, the sentence does not get written: the shape bends. The prose
rules each cost a bad sentence to find, and they are about whether a sentence is true and worth
its place, which outranks where it sits. The specific tensions are named in "Where the two halves
pull against each other", at the end.

When a lesson from a node is worth keeping, it becomes a rule here, with at most a one-line
example. Add to the prose rules when a new tic is spotted.

---

# Part 1 — The prose rules: the tics to avoid

- Don't close a description with an exclusivity flourish: "and nothing else", "nothing more",
  "that's all it does", "no X, no Y, just Z". It adds emphasis without adding information, and it
  had become a verbal tic across the collection. Say what the thing does. If what it *doesn't* do
  is the point (the kernel reports the power button but doesn't shut down), name that specific
  thing in its own sentence.

- Don't call anything "load-bearing". It isn't how the thing is described in IT, and as a
  metaphor it says only "this matters" while sounding like it explained why. Say what depends on
  it and what breaks when it goes: which process reads the file, which startup the symlink
  survives, what the next login does without it.

- Reserve "broke it" (and "broken") for things that are actually broken: a service that won't
  start, a file that won't parse, a permission that stops the job running. Don't use it for a
  theory that turned out wrong, a mystery that finally yielded or a habit someone dropped — say
  what actually happened to the thing.

- Don't end on a summarising epigram. The tempting last sentence counts up what the text
  contained and states its moral — "three names, one binary, and the only one that mattered was
  the one nobody had typed" — and it lands as a punchline that tells the reader what they just
  read. Finish on something concrete instead and let the reader draw the conclusion: the last
  command run, the line of output, the file that ends up on disk.

- Don't hang a wry aside off a fact. The shape is a concrete detail, a comma, and a relative
  clause that reframes it knowingly — "the flow records came in on Mondays, and Marit read them
  on Mondays, which was the only part of the arrangement anyone had ever written down". It is
  texture added for its own sake: it invokes a history ("the arrangement") the text does not have
  and never uses, its wit is built on an absence, and the knowingness is generic enough to fit
  any team anywhere. The variants are all the same move — `which was the only X anyone had ever
  Y`, `not that anyone had asked`, `for reasons nobody could reconstruct`. Stop at the fact. If
  the history behind it matters, go and find out what it was; if it doesn't, the aside is a
  promise the text never pays.

  The same goes for the folksy tag that personifies software — "one argument per line, the way the
  init script wants them". An init script does not want anything, and the clause only re-asserts
  that the format is mandatory, which the first half already said.

  Fix these by deleting them, not by writing a better one. A replacement aside, chosen more
  carefully, is the next tic.

  Attitude is also where unchecked facts hide. A throwaway clause does not feel like an
  assertion, so it does not get grepped for the way the error message and the exit code do — and
  that init script turned out to be a systemd unit, and the format belonged to the launcher's
  config file rather than to either. Anything named in an aside gets verified against the sources
  on the same terms as the rest.

  When one of these comes out, cut it and stop. The repair is not a true fact in the same slot:
  "the way the init script wants them" became "Systemd started them by instance name,
  `anytun@pop-ams`", which is correct, checked, and does nothing — nothing else in the node
  touches the service manager, the instance name is visible in the config path named eight words
  earlier, and the paragraph now ends on its dullest noun. That sentence is there to spend the
  research that went into it. Verifying something does not entitle it to a place; the sentence
  before it was already finished.

- Don't discharge "why does this feature exist" with a compressed hypothetical. The shape is
  "without it you are back to pinning `-r` and `-o` by hand on every host and hoping the peer
  never changes address": a workaround named rather than shown, in one clause, with the
  requirement ticked off. It switches into an instructional second person in the middle of a
  paragraph about what the daemon does, and it ends on the weary-sysadmin flourish — "and hoping
  X never Y" — that the aside rule already covers.

  It is also the likeliest sentence to be plain false, and for a structural reason: it describes
  a situation that never happened, so there is no output to compare it against and nothing
  obvious to grep. That clause was wrong. `anytun` autodetects — a host with an empty connection
  list and no `-r` adopts the sender of the first packet it sees — so nobody ever pins `-r` and
  `-o` by hand. The real answer was better anyway: the autodetect branch is guarded on the
  connection list being empty, so it fires once per host and never again.

  State the loss in the indicative, from the code: which branch does not fire, what the host does
  not have, which packet is dropped where. That is both true and more concrete than the
  hypothetical it replaces.

- Don't locate one thing by its nearness to another, and don't give software a will. "The
  sentence in `anytun-controld(8)`, one man page over" borrows the adjacency of a shelf for
  something that is not arranged in a row; the page had already been named exactly, and "nearby"
  is not a location for documentation. "`showtables` prints what it chooses to print" hands a
  program a preference in order to avoid saying what it does.

  Both are placeholders standing where a checkable fact goes, and the fact is always better:
  `showtables` prints two lines and drops the rest, because in `anytun-showtables.cpp` the line
  that would print the key derivation type is commented out. That is shorter than the
  personification and it changes what the passage means — the tool is not withholding anything,
  someone commented out a line, and the bytes are on the socket either way.

- Don't announce the next move before the text makes it. "She did not know what 2342 was. That
  was the first thing to fix." — the verdict sentence says what is about to happen, and then the
  heading says it again, and then the text does it. One is enough, and it should be the text
  itself. The tell is a short flat statement followed by a short verdict, alone in its own
  paragraph at a section seam: a cadence borrowed to make a beat land, with no second fact in it.
  The verb usually gives it away too, reaching for a brisk register and mis-picking — nobody
  *fixes* not knowing what a port is, they go and find out. Cut the verdict, keep the fact, and
  let the next paragraph start.

- Don't label a section with its function. "What the port is for" announces that an explanation
  is coming, and hands over the shape of the answer in advance. The test is whether the heading
  could be pasted into another node: "What the port is for", "The investigation", "The fix",
  "Background" all could, so they name nothing and only mark a slot. A set of them is worse than
  one, because setup / explanation / resolution is the generic shape of a write-up rather than
  anything this topic had, and headings are where that shape becomes visible.

  A node is usually better off with fewer headings than it first wants: a blank line carries a
  break. Where one stays, it should name something only this node has — the port number, a line
  of the output, the word someone remembered wrong.

- Don't close a comparison by borrowing the unit from one side and the quantity from the other.
  "The attestation went out Thursday afternoon, two files later than the SPDX report had said it
  needed to be" reaches for a crisp final beat and produces a sentence that doesn't parse:
  "later" measures time, but what actually changed between the report and the attestation was a
  count, three license entries instead of the scanner's one, not a date. It reads as punchy on a
  first pass and falls apart the moment someone asks what it means, because the two halves were
  never commensurable. Compare the two things in the unit they actually share — a count against a
  count, a time against a time — or compare them directly instead of building a ratio: "three
  license entries where the SPDX report had given one."

---

# Part 2 — Node shape

## The node

- **One topic per node.** A section that would be true elsewhere belongs there, linked from here.
- **No title heading**: both the published page and the viewer already show the title. Sections
  are `##`, subsections `###`; no `#`, and `####` only when unavoidable.
- Nodes are usually well under the character limit. A node that grows past about half of it is
  often two topics: consider splitting it.

## The opening

The opening is the text before the first section. A reader who stops there knows the main point.
It is also what the published site uses for the page's meta description, so it is the first thing
a search result or a shared link shows.

- It states the **main point in full sentences**, not a caption ("How refs are stored.") or a
  string of fragments.
- It says **what makes the topic hard or important**; for a hub, how its children divide the
  topic. The sections follow that order.
- It holds **only** the main point: background that belongs to another node stays there and is
  linked where it is needed; edge cases, quirks and figures go into sections.
- Usually 2 to 5 sentences, or one sentence and a short list.
- It does **not** list or summarise the sections that follow: the headings already show them.

Before: "Loose objects. Zlib, header, SHA-1; packed later."

After: "Git writes every new object as its own file, compressed, named by the hash of its
contents. That is simple and makes writes cheap, but a repository with a million objects then has
a million files, which is why `git gc` packs them."

## Language

- Plain, direct sentences; present tense; active voice. One spelling (British or American)
  throughout a node.
- No filler ("Note that", "It is important to", "basically").
- **Bold** for a key term where it is defined, not for general emphasis.
- `Code spans` for names that appear literally in files or code (`git cat-file`, `refs/heads`).

## Anticipating the reader's questions

A node is not done while a sentence leaves its likely reader (someone who knows the parent topic,
not this node) asking "why?", "how?", "really?" or "what does that mean?". Typical triggers: a
surprising word, a claim with no reason, a rule with no consequence (what happens if it is
broken?), a figure with no scale, an undefined term.

- Make sure the **content contains the answers**, here or through a link where the concept is
  used. A question that belongs to another node is answered there.
- Write the answers as **prose**, not as questions and answers, and not as one section per
  question: "The cat ate the mouse" answers both "what did the cat eat?" and "what ate the
  mouse?". Asked "what colour was the cat?", write "The grey cat ate the mouse".
- The list of questions is a working tool: keep it neither in the node nor here.
- Every answer is checked, like everything else. An unanswered question is better than an
  invented answer: leave it out, or say what is not known.

## Sources and certainty

- Say where a fact comes from when it is not obvious: the user, a document (with its section), a
  measurement (what was measured, where, when). A bare figure cannot be checked or reused.
- Statements that were not checked against a source are marked as such, in a final "Sources"
  section or inline, not in the opening.
- Facts that change over time (versions, what is installed) are dated.
- Where the topic is a packaged program, the source is the package: see "Ground the content in
  the sources" in `CLAUDE.md`.

## Tables, lists, examples

- Tables for comparisons and mappings; lists for steps and enumerations; prose for explanations.
- The main difficulties get their own sections, not a row in a table next to minor items.
- Examples are real data (a real command, a real output) labelled as such, or are clearly marked
  as made up.
- Code blocks carry a language tag (`sh`, `json`, `yaml`).

## Cross-references

- Refer to another node by its **title** (or path), never by position ("the sibling node",
  "above"), since nodes move.
- Put the "see ..." pointer where the concept is used, not in a list in the opening.
- Every reference in prose has a matching link, with a `note` saying why. The published page
  turns those links into its "Related" section, so a reference with no link disappears from the
  site.

---

# Where the two halves pull against each other

Two real tensions. Both resolve towards Part 1.

**Headings.** Part 2 gives nodes a section structure; Part 1 says a node is usually better off
with fewer headings than it first wants, and never with headings that name their own function. A
node with three sections called "Background", "How it works" and "Gotchas" follows Part 2's shape
and breaks Part 1's rule, and Part 1 wins: drop to the headings that name something only this
node has, and let blank lines carry the rest. Sections are for a node that genuinely has distinct
parts, not a form to fill in.

**Answering the reader's questions.** Part 2 asks that no likely question be left hanging. That
pressure is exactly what produces the compressed hypothetical ("without it you'd have to ...") and
the confident aside, because an invented answer closes a question as neatly as a real one and
costs nothing to write. A question is answered from the sources or it is not answered here. If
the answer isn't in the sources and can't be found, the honest options are to leave the question
open, say what is not known, or drop the sentence that raised it — never to fill the gap with
something plausible.
