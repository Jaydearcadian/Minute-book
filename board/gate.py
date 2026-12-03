#!/usr/bin/env python3
"""PreToolUse hook entry point. Exit 0 = ALLOW, exit 2 = DENY. Any error = DENY."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import ledger  # noqa: E402
import store  # noqa: E402
from decide import decide  # noqa: E402
from rules import ROOT, load_spec_rules, sha256_file, to_rel  # noqa: E402

PATH_KEY = {"fs_write": "path", "fs_append": "path", "str_replace": "path", "delete_file": "targetFile"}
QUIET = {"READONLY_COMMAND", "GIT_COMMAND", "EMPTY_COMMAND", "UNGOVERNED"}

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
        out.append({"path": rel, "pre": sha256_file(real)})
    return {"tool": tool, "targets": out, "command": inp.get("command"), "cwd": to_rel(cwd)}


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
            ledger.append(
                "DECISION",
                tool=proposal["tool"],
                inputs={"minute": minute_no, "mandate_ok": mandate_ok, "rules_sha": rules_sha,
                        "proposal": proposal, "clearances": clearances},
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
