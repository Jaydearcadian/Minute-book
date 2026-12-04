"""The pure decision function. No file, network or clock access.

Both the live gate and the replay call decide(), so every recorded decision can be
re-derived from the inputs stored next to it in the ledger."""
import posixpath
import shlex

from rules import matches

ALLOW, DENY = "ALLOW", "DENY"
_PUNCT = set("();<>|&")
FALLBACK_OPERATOR = ["python3 board/cli.py"]


def _tokens(cmd):
    lex = shlex.shlex(cmd, posix=True, punctuation_chars=True)
    lex.whitespace_split = True
    return list(lex)


def _is_op(tok):
    return bool(tok) and all(c in _PUNCT for c in tok)


def _roots(rules):
    rel, ab = set(), set()
    for p in list(rules.get("frozen", [])) + list(rules.get("controlled", [])):
        if p.startswith("/"):
            ab.add(p.split("*")[0].rstrip("/"))
        else:
            seg = p.split("/")[0]
            if seg and "*" not in seg:
                rel.add(seg)
    return rel, ab


def _governed_ref(rules, cwd, toks):
    rel, ab = _roots(rules)
    for tok in toks:
        if _is_op(tok):
            continue
        for root in rel:
            if tok == root or tok.startswith(root + "/") or ("/" + root + "/") in tok or tok.endswith("/" + root):
                return True
        for root in ab:
            if root and (tok == root or tok.startswith(root + "/") or (root + "/") in tok):
                return True
        if tok.startswith("-") or not tok:
            continue
        if cwd is not None and not tok.startswith("/"):
            joined = posixpath.normpath(posixpath.join(cwd, tok))
        else:
            joined = posixpath.normpath(tok)
        first = joined.split("/")[0]
        if first in rel:
            return True
        for root in ab:
            if root and (joined == root or joined.startswith(root + "/")):
                return True
    return False


def _decide_shell(rules, cwd, command):
    cmd = command or ""
    try:
        toks = _tokens(cmd)
    except ValueError:
        return DENY, "SHELL_UNPARSEABLE", None
    if not toks:
        return ALLOW, "EMPTY_COMMAND", None
    compound = ("\n" in cmd) or ("`" in cmd) or any(_is_op(t) for t in toks)
    if not compound:
        for oc in rules.get("operator_commands", FALLBACK_OPERATOR):
            parts = oc.split()
            if toks[: len(parts)] == parts:
                return ALLOW, "OPERATOR_COMMAND", None
        prog = posixpath.basename(toks[0])
        if prog in rules.get("readonly_programs", []):
            return ALLOW, "READONLY_COMMAND", None
        for tc in rules.get("test_commands", []):
            parts = tc.split()
            if toks[: len(parts)] == parts:
                return ALLOW, "TEST_COMMAND", None
        if prog == "git" and len(toks) > 1 and toks[1] in rules.get("git_subcommands", []):
            return ALLOW, "GIT_COMMAND", None
    if _governed_ref(rules, cwd, toks):
        return DENY, "SHELL_TOUCHES_GOVERNED", None
    return ALLOW, "SHELL_UNGOVERNED", None


def _decide_path(rules, minute, path, pre, clearances):
    if matches(path, rules.get("frozen", [])):
        return DENY, "FROZEN", None
    if not matches(path, rules.get("controlled", [])):
        return ALLOW, "UNGOVERNED", None
    cands = [c for c in clearances if c["path"] == path]
    open_now = [c for c in cands if c["status"] == "open" and c["minute"] == minute]
    if open_now:
        for c in open_now:
            if c["pre_image"] == pre:
                return ALLOW, "CLEARED", c["id"]
        return DENY, "PRE_IMAGE_MISMATCH", None
    if any(c["status"] == "open" for c in cands):
        return DENY, "STALE_MANDATE", None
    if any(c["status"] == "consumed" for c in cands):
        return DENY, "ALREADY_CONSUMED", None
    return DENY, "NO_CLEARANCE", None


def decide(rules, minute, mandate_ok, proposal, clearances):
    """Return (decision, reason, clearance_id).

    rules       the published rules of the current minute, or None
    minute      current minute number, or None when nothing is published
    mandate_ok  True when the spec's mandate block matches the current minute
    proposal    {"tool", "targets": [{"path", "pre"}], "command", "cwd"}
    clearances  clearances relevant to the targets: {"id","path","minute","pre_image","status"}
    """
    tool = proposal["tool"]
    bad = None if (minute is not None and mandate_ok) else ("MANDATE_DRIFT" if minute is not None else "NO_MANDATE")
    if tool == "execute_bash":
        d = _decide_shell(rules or {}, proposal.get("cwd"), proposal.get("command"))
        # "resolved" lists real paths the gate saw shell arguments reach through a symlink.
        # The gate records them, so this stays pure and replayable; older rows have none.
        if d[1] == "SHELL_UNGOVERNED" and _governed_ref(rules or {}, None, proposal.get("resolved") or []):
            d = (DENY, "SHELL_TOUCHES_GOVERNED", None)
        if bad and d[1] != "OPERATOR_COMMAND":
            return DENY, bad, None
        return d
    if bad:
        return DENY, bad, None
    last = (ALLOW, "NO_TARGET", None)
    for t in proposal.get("targets", []):
        r = _decide_path(rules, minute, t["path"], t["pre"], clearances)
        if r[0] == DENY:
            return r
        last = r
    return last
