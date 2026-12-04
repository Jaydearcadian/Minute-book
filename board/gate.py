#!/usr/bin/env python3
"""PreToolUse hook entry point. Exit 0 = ALLOW, exit 2 = DENY. Any error = DENY."""
import hashlib
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import ledger  # noqa: E402
import store  # noqa: E402
from decide import decide  # noqa: E402
from rules import ROOT, load_spec_rules, sha256_file, to_rel  # noqa: E402

PATH_KEY = {"fs_write": "path", "fs_append": "path", "str_replace": "path", "delete_file": "targetFile"}
QUIET = {"READONLY_COMMAND", "GIT_COMMAND", "EMPTY_COMMAND", "UNGOVERNED"}

# The ledger is public and permanent, so secrets never go in. The decision is made on the
# original command; the ledger stores the redacted form.
_W = r"[^\s\"';&|<>()`]+"  # a "word" that never swallows quotes or shell operators
_SECRET = re.compile(
    r"(?i)(bearer\s+)" + _W
    + r"|(authorization:\s*)" + _W + r"(?:\s+" + _W + r")?"
    # token prefixes are redacted at any length, so even a partial token never reaches the ledger
    + r"|\b(?:ghp_|gho_|ghs_|ghu_|github_pat_|glpat-|vcp_|xox[abp]-)[A-Za-z0-9_\-]+"
    + r"|\b(?:sk-|AKIA)[A-Za-z0-9_\-]{8,}"
    + r"|((?:token|secret|password|passwd|api[_-]?key)\s*[=:]\s*)" + _W
)


def redact(text):
    if not text:
        return text
    return _SECRET.sub(lambda m: (m.group(1) or m.group(2) or m.group(3) or "") + "[REDACTED]", text)


HINTS = {
    "FROZEN": "This path is frozen. No clearance can unlock it.",
    "NO_CLEARANCE": 'Ask the operator: python3 board/cli.py clear {path} --reason "<why>"',
    "PRE_IMAGE_MISMATCH": "The file changed since the clearance was issued. Ask for a fresh clearance.",
    "STALE_MANDATE": "The mandate was republished after this clearance. Ask for a fresh clearance.",
    "ALREADY_CONSUMED": "That clearance was already used. One clearance allows one edit.",
    "ALREADY_CONSUMED_RACE": "Another call used this clearance first.",
    "MANDATE_DRIFT": "The mandate block in the spec does not match the latest minute. Operator must run: python3 board/cli.py publish --reason ...",
    "NO_MANDATE": "No mandate has been published. Operator must run: python3 board/cli.py publish --reason ...",
    "SHELL_TOUCHES_GOVERNED": "That shell command references a governed path. Use the file tools and ask for a clearance.",
    "SHELL_UNPARSEABLE": "The shell command could not be parsed, so it is refused.",
}


def _h(data):
    return hashlib.sha256(data).hexdigest()


def expected_post(tool, inp, real):
    """SHA-256 values the file may have after this exact tool call, or None when unknown.

    Measured behaviour of the Kiro tools: fs_write writes the bytes given; fs_append adds one
    newline first only when the file does not already end in one; str_replace is exact."""
    try:
        if tool == "fs_write":
            return [_h(inp["text"].encode("utf-8"))]
        if tool in ("fs_append", "str_replace"):
            with open(real, "rb") as f:
                cur = f.read()
            if tool == "fs_append":
                sep = b"\n" if cur and not cur.endswith(b"\n") else b""
                return [_h(cur + sep + inp["text"].encode("utf-8"))]
            old, new = inp["oldStr"].encode("utf-8"), inp["newStr"].encode("utf-8")
            if inp.get("replace_all"):
                return [_h(cur.replace(old, new))]
            if cur.count(old) != 1:
                return None
            return [_h(cur.replace(old, new, 1))]
        if tool == "delete_file":
            return [None]
    except Exception:
        return None
    return None


def build_proposal(payload):
    tool = payload.get("tool_name") or ""
    inp = payload.get("tool_input") or {}
    cwd = inp.get("cwd") or payload.get("cwd") or ROOT
    targets = []
    if tool in PATH_KEY:
        raw = inp.get(PATH_KEY[tool])
        if not raw:
            raise ValueError("%s call without a path" % tool)
        targets.append(raw)
    elif tool == "createHook":
        targets.append(os.path.join(ROOT, ".kiro", "hooks", "%s.json" % inp.get("id", "")))
    elif tool != "execute_bash":
        for k in ("path", "targetFile", "file_path"):
            if inp.get(k):
                targets.append(inp[k])
    out = []
    for raw in targets:
        rel = to_rel(raw, cwd)
        real = os.path.join(ROOT, rel) if not rel.startswith("/") else rel
        out.append({"path": rel, "pre": sha256_file(real), "post": expected_post(tool, inp, real)})
    prop = {"tool": tool, "targets": out, "command": inp.get("command"), "cwd": to_rel(cwd)}
    if tool == "execute_bash":
        prop["resolved"] = resolve_links(inp.get("command"), cwd)
    return prop


def resolve_links(command, cwd):
    """Real paths that shell arguments reach through a symlink.

    decide() may not touch the disk, so the gate resolves every argument that exists and
    records its real path when it differs from the path as typed. Replay reads the
    recorded list. Any error here yields an empty list, never a crash."""
    try:
        from decide import _tokens, _is_op
        toks = _tokens(command or "")
    except Exception:
        return []
    out = set()
    for t in toks:
        if not t or _is_op(t) or t.startswith("-"):
            continue
        try:
            p = t if os.path.isabs(t) else os.path.join(cwd, t)
            if not os.path.lexists(p):
                continue
            lex = os.path.normpath(os.path.abspath(p))
            if lex == ROOT or lex.startswith(ROOT + os.sep):
                lex = os.path.relpath(lex, ROOT).replace(os.sep, "/")
            real = to_rel(p)
        except Exception:
            continue
        if real != lex:
            out.add(real)
    return sorted(out)


def current_state():
    minute = store.latest_minute()
    try:
        _, spec_sha = load_spec_rules()
    except Exception:
        spec_sha = None
    if minute is None:
        return None, None, False, None
    return minute["rules"], minute["version"], spec_sha == minute["mandate_sha256"], minute["mandate_sha256"]


def main():
    try:
        payload = json.load(sys.stdin)
        rules, minute_no, mandate_ok, rules_sha = current_state()
        proposal = build_proposal(payload)
        paths = [t["path"] for t in proposal["targets"]]
        clearances = store.load_clearances(paths) if paths else []
        decision, reason, cid = decide(rules, minute_no, mandate_ok, proposal, clearances)
        if decision == "ALLOW" and cid and not store.consume(cid):
            decision, reason, cid = "DENY", "ALREADY_CONSUMED_RACE", None
        if reason not in QUIET:
            logged = dict(proposal, command=redact(proposal["command"]))
            ledger.append(
                "DECISION",
                tool=proposal["tool"],
                inputs={"minute": minute_no, "mandate_ok": mandate_ok, "rules_sha": rules_sha,
                        "proposal": logged, "clearances": clearances},
                decision=decision, reason=reason, clearance=cid,
            )
    except Exception as e:  # fail closed
        sys.stderr.write("DENIED by the board [GATE_ERROR]: %r\n" % (e,))
        sys.exit(2)
    if decision == "ALLOW":
        sys.exit(0)
    path = paths[0] if paths else ""
    sys.stderr.write("DENIED by the board [%s]: %s\n" % (reason, HINTS.get(reason, "").format(path=path)))
    sys.exit(2)


if __name__ == "__main__":
    main()
