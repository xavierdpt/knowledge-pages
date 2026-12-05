#!/usr/bin/env python3
"""Collect the fatal error messages of git: every die()/die_errno() call site.

Usage:  python3 scripts/extract-die-messages.py <git source tree> <output .txt>
  e.g.  python3 scripts/extract-die-messages.py src/git-2.43.0 \
            data/reference/git-die-messages.txt

Reads every *.c of an unpacked git source tree (see CLAUDE.md on src/) and
writes one line per call site: <file>:<line> TAB <call> TAB <format string>.

How a call site is found and read:
  - comments are blanked out, keeping newlines so line numbers stay true;
  - the search for `die(` runs on a second copy in which the contents of
    string literals are blanked too, so that the "die()" inside a message
    like "die() should not be called in child" is not taken for a call;
  - the argument list is read from the real source with a balanced-paren
    scan, so a call split over several lines is still read whole, and
    adjacent string literals are concatenated the way the compiler does.

The RESOLVED and PASSTHROUGH tables below are tied to the version of git they
were read in (2.43.0). Against another version the script does not go wrong
silently: an entry that no longer matches shows up in the "could not be
resolved" section of the output, and the final line prints its count.
"""
import os, re, sys

CALL = re.compile(r'(?<![A-Za-z0-9_])(die|die_errno)\s*\(')
LIT = re.compile(r'"((?:[^"\\]|\\.)*)"')
SKIP_DIRS = ('.git', '.pc', 'debian')


def blank(text):
    """Spaces of the same length as text, keeping its newlines."""
    return ''.join('\n' if ch == '\n' else ' ' for ch in text)


def prepare(s):
    """Return (source, masked): comments blanked in both, strings in masked."""
    src, masked, i, n = [], [], 0, len(s)
    while i < n:
        c = s[i]
        if c == '"' or c == "'":
            start = i
            i += 1
            while i < n:
                if s[i] == '\\':
                    i += 2
                    continue
                if s[i] == c:
                    i += 1
                    break
                i += 1
            src.append(s[start:i])
            # Keep the quotes, blank what is between them.
            masked.append(c + blank(s[start+1:i-1]) + s[i-1] if i - start > 1
                          else s[start:i])
            continue
        if c == '/' and i + 1 < n and s[i+1] == '*':
            j = s.find('*/', i + 2)
            j = n if j < 0 else j + 2
            src.append(blank(s[i:j]))
            masked.append(blank(s[i:j]))
            i = j
            continue
        if c == '/' and i + 1 < n and s[i+1] == '/':
            j = s.find('\n', i)
            j = n if j < 0 else j
            src.append(blank(s[i:j]))
            masked.append(blank(s[i:j]))
            i = j
            continue
        src.append(c)
        masked.append(c)
        i += 1
    return ''.join(src), ''.join(masked)


def skip_string(s, i):
    """Index just past the string literal starting at i."""
    q = s[i]
    i += 1
    n = len(s)
    while i < n:
        if s[i] == '\\':
            i += 2
            continue
        if s[i] == q:
            return i + 1
        i += 1
    return i


def args_of(s, open_paren):
    """The text between the call's parentheses, or None if unbalanced."""
    depth, i, n = 0, open_paren, len(s)
    while i < n:
        c = s[i]
        if c == '"' or c == "'":
            i = skip_string(s, i)
            continue
        if c == '(':
            depth += 1
        elif c == ')':
            depth -= 1
            if depth == 0:
                return s[open_paren+1:i]
        i += 1
    return None


def first_arg(args):
    """The format argument: everything up to the first top-level comma."""
    depth, i, n = 0, 0, len(args)
    while i < n:
        c = args[i]
        if c == '"' or c == "'":
            i = skip_string(args, i)
            continue
        if c in '([':
            depth += 1
        elif c in ')]':
            depth -= 1
        elif c == ',' and depth == 0:
            return args[:i]
        i += 1
    return args


def unescape(text):
    return (text.replace('\\n', '\n').replace('\\t', '\t')
                .replace('\\"', '"').replace('\\\\', '\\'))


# Call sites whose format argument is a named constant or a local variable,
# resolved by reading the definition in the same file. Keyed by <file>:<name>,
# or <file>:<name>@<line> where one name holds different messages in one file.
RESOLVED = {
    'branch.c:upstream_not_branch':
        "cannot set up tracking information; starting point '%s' is not a branch",
    'builtin/credential-cache--daemon.c:permissions_advice':
        "The permissions on your socket directory are too loose; other\n"
        "users may be able to read your cached credentials. Consider running:\n"
        "\n\tchmod 0700 %s",
    'builtin/gc.c:FAILED_RUN': "failed to run %s",
    'builtin/push.c:message_detached_head_die':
        "You are not currently on a branch.\n"
        "To push the history leading to the current (detached HEAD)\n"
        "state now, use\n"
        "\n    git push %s HEAD:<name-of-remote-branch>\n",
    'builtin/repack.c:incremental_bitmap_conflict_error':
        "Incremental repacks are incompatible with bitmap indexes.  Use\n"
        "--no-write-bitmap-index or disable the pack.writeBitmaps configuration.",
    'config.c:include_depth_advice':
        "exceeded maximum include depth (%d) while including\n\t%s\nfrom\n\t%s\n"
        "This might be due to circular includes.",
    'config.c:bad_numeric': "bad numeric config value '%s' for '%s': %s",
    'help.c:bad_interpreter_advice':
        "'%s' appears to be a git command, but we were not\n"
        "able to execute it. Maybe git-%s is broken?",
    'refs.c:str': "update_ref failed for ref '%s': %s",
    'convert.c:error_msg@293': "BOM is prohibited in '%s' if encoded as %s",
    'convert.c:error_msg@308': "BOM is required in '%s' if encoded as %s",
    'convert.c:msg@417': "failed to encode '%s' from %s to %s",
    'convert.c:msg@460': "encoding '%s' from %s to %s and back is not the same",
}

# Call sites that carry no message of their own: die() and die_errno()
# themselves, and the wrappers that forward a caller's format string.
# Keyed by <file>|<the format argument as written>.
PASSTHROUGH = {
    'usage.c|const char *err': 'die(): the definition itself',
    'usage.c|const char *fmt': 'die_errno(): the definition itself',
    'compat/winansi.c|fmt':
        "die_lasterr(): forwards its caller's format to die_errno()",
    'contrib/credential/osxkeychain/git-credential-osxkeychain.c|const char *err':
        "the credential helper's own local die()",
    'contrib/credential/wincred/git-credential-wincred.c|const char *err':
        "the credential helper's own local die()",
}


def resolve(rel, line, expr):
    name = expr.strip()
    if name.startswith('_(') and name.endswith(')'):
        name = name[2:-1].strip()
    for key in ('%s:%s@%d' % (rel, name, line), '%s:%s' % (rel, name)):
        if key in RESOLVED:
            return RESOLVED[key]
    return None


def collect(root):
    rows, unresolved, passthrough = [], [], []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in sorted(filenames):
            if not fn.endswith('.c'):
                continue
            path = os.path.join(dirpath, fn)
            rel = os.path.relpath(path, root)
            with open(path, encoding='utf-8', errors='replace') as fh:
                src, masked = prepare(fh.read())
            for m in CALL.finditer(masked):
                line = masked.count('\n', 0, m.start()) + 1
                args = args_of(src, m.end() - 1)
                if args is None:
                    continue
                fmt = first_arg(args)
                parts = LIT.findall(fmt)
                if parts:
                    rows.append((rel, line, m.group(1),
                                 unescape(''.join(parts)), None))
                    continue
                expr = ' '.join(fmt.split())
                why = PASSTHROUGH.get('%s|%s' % (rel, expr))
                if why:
                    passthrough.append((rel, line, m.group(1), why))
                    continue
                text = resolve(rel, line, expr)
                if text is None:
                    unresolved.append((rel, line, m.group(1), expr))
                else:
                    rows.append((rel, line, m.group(1), text, expr))
    for lst in (rows, unresolved, passthrough):
        lst.sort(key=lambda r: (r[0], r[1]))
    return rows, unresolved, passthrough


def write(out, root, rows, unresolved, passthrough):
    version = os.path.basename(os.path.abspath(root))
    with open(out, 'w', encoding='utf-8') as fh:
        fh.write("The fatal error messages of git: every die() and die_errno()"
                 " call site\n")
        fh.write("=" * 78 + "\n\n")
        fh.write("Read from the C sources of %s, the Ubuntu source package"
                 " unpacked in\n" % version)
        fh.write("src/, by scripts/extract-die-messages.py. Every *.c outside"
                 " .pc/ and debian/\n")
        fh.write("was scanned: %d call sites carry a message.\n\n"
                 % len(rows))
        fh.write("One line per call site:\n\n")
        fh.write("    <file>:<line> <TAB> <call> <TAB> <message>\n\n")
        fh.write("The message is the format string as git compiles it, with"
                 " the adjacent\n")
        fh.write("literals of a multi-line call joined: %s, %d and friends are"
                 " filled in at\n")
        fh.write("run time. An embedded newline or tab is written \\n or \\t,"
                 " so that one call\n")
        fh.write("site stays on one line. git prefixes the message with"
                 " \"fatal: \" when it\n")
        fh.write("prints it, and translates it where the call wraps the format"
                 " in _().\n\n")
        fh.write("Where the format argument is a named constant or a local"
                 " variable rather\n")
        fh.write("than a literal, the message was read from its definition and"
                 " the line\n")
        fh.write("carries a trailing <TAB> [via <expression>].\n\n")
        fh.write("-" * 78 + "\n\n")
        for rel, line, call, text, via in rows:
            fh.write("%s:%d\t%s\t%s%s\n" % (
                rel, line, call,
                text.replace('\n', '\\n').replace('\t', '\\t'),
                '\t[via %s]' % via if via else ''))
        if unresolved:
            fh.write("\n\n" + "-" * 78 + "\n")
            fh.write("## Call sites whose message could not be resolved (%d)\n\n"
                     % len(unresolved))
            fh.write("The format argument is an expression the script does not"
                     " follow. Read the\n")
            fh.write("file to see what it holds.\n\n")
            for rel, line, call, expr in unresolved:
                fh.write("%s:%d\t%s\t%s\n" % (rel, line, call, expr))
        fh.write("\n\n" + "-" * 78 + "\n")
        fh.write("## Not messages: die() itself and the wrappers that forward"
                 " a format (%d)\n\n" % len(passthrough))
        for rel, line, call, why in passthrough:
            fh.write("%s:%d\t%s\t%s\n" % (rel, line, call, why))


def main(argv):
    if len(argv) != 3:
        sys.exit(__doc__.strip().split('\n\n')[1])
    root, out = argv[1], argv[2]
    rows, unresolved, passthrough = collect(root)
    write(out, root, rows, unresolved, passthrough)
    print("messages: %d   unresolved: %d   not messages: %d   -> %s"
          % (len(rows), len(unresolved), len(passthrough), out))


if __name__ == '__main__':
    main(sys.argv)
