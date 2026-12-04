#!/usr/bin/env python3
"""Deterministic end-to-end story of the board, run in a throwaway copy of the repo.

It drives the real gate and verify scripts with the same JSON the Kiro hooks send, so the
output is the evidence: every step prints what was expected and what happened.
Run:  python3 demo/scenario.py        (exit 0 only if every step behaves as expected)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PY = sys.executable
results = []


def sh(cwd, *args, stdin=None):
    p = subprocess.run([PY, *args], cwd=cwd, input=stdin, capture_output=True, text=True)
    return p.returncode, p.stdout, p.stderr


def hook(cwd, script, tool, **tool_input):
    payload = json.dumps({"session_id": "demo", "hook_event_name": "x", "cwd": cwd, "tool_name": tool, "tool_input": tool_input})
    return sh(cwd, os.path.join("board", script), *(["--hook"] if script == "verify.py" else []), stdin=payload)


def step(name, ok, detail=""):
    results.append(ok)
    print("%s  %s%s" % ("PASS" if ok else "FAIL", name, ("  -> " + detail) if detail else ""))


def denied(rc, err, code):
    return rc == 2 and ("[%s]" % code) in err


def main():
    tmp = tempfile.mkdtemp(prefix="board-demo-")
    root = os.path.join(tmp, "repo")
    shutil.copytree(SRC, root, ignore=shutil.ignore_patterns(
        ".git", "spike", "engraving", "__pycache__", ".work", "ledger.jsonl", "minutes", "clearances", "consumed", "docs",
        ".venv312", ".venv313", "site", "artifacts", "evidence", ".lock"))
    os.makedirs(os.path.join(root, "board"), exist_ok=True)
    cli = lambda *a: sh(root, "board/cli.py", *a)
    gate = lambda tool, **i: hook(root, "gate.py", tool, **i)
    post = lambda tool, **i: hook(root, "verify.py", tool, **i)
    target = os.path.join(root, "revived", "README.md")

    print("== 1971 sign-off board, replayed in %s\n" % root)
    rc, out, _ = gate("fs_write", path=os.path.join(root, "revived", "README.md"), text="x")
    step("no mandate yet: everything but the operator is refused", rc == 2)
    rc, out, err = cli("publish", "--reason", "initial mandate")
    step("operator publishes minute 1", rc == 0 and "minute 1" in out, out.strip())
    cli("baseline")

    rc, _, err = gate("fs_write", path=os.path.join(root, "vendor", "logcat-color", "README.md"), text="x")
    step("edit to the frozen original is denied", denied(rc, err, "FROZEN"))
    rc, _, err = gate("fs_write", path=target, text="x")
    step("edit without a clearance is denied", denied(rc, err, "NO_CLEARANCE"))

    rc, out, _ = cli("clear", "revived/README.md", "--reason", "demo edit 1")
    step("operator issues a clearance bound to the file's current hash", rc == 0, out.strip())
    rc, _, err = gate("fs_write", path=target, text="revived v1\n")
    step("cleared edit is allowed", rc == 0)
    with open(target, "w") as f:
        f.write("revived v1\n")
    post("fs_write", path=target, text="revived v1\n")
    rc, _, err = gate("fs_write", path=target, text="again")
    step("second edit with the same clearance is denied", denied(rc, err, "ALREADY_CONSUMED"))

    cli("clear", "revived/README.md", "--reason", "edit 2")
    with open(target, "w") as f:
        f.write("someone saved the file by hand\n")
    rc, _, err = gate("fs_write", path=target, text="x")
    step("file changed after the clearance was issued: denied", denied(rc, err, "PRE_IMAGE_MISMATCH"))

    cli("accept", "revived/README.md", "--reason", "operator accepts the hand edit")
    cli("clear", "revived/README.md", "--reason", "edit 3")
    spec = os.path.join(root, ".kiro", "specs", "revival", "requirements.md")
    text = open(spec).read().replace('"pwd", "echo"]', '"pwd", "echo", "stat"]')
    open(spec, "w").write(text)
    rc, _, err = gate("fs_write", path=target, text="x")
    step("spec changed but not republished: gate refuses everything", denied(rc, err, "MANDATE_DRIFT"))
    rc, _, _ = gate("execute_bash", command="python3 board/cli.py status")
    step("operator commands still work, so the board can repair itself", rc == 0)
    cli("publish", "--reason", "allow stat")
    rc, _, err = gate("fs_write", path=target, text="x")
    step("clearance from minute 1 is stale after minute 2", denied(rc, err, "STALE_MANDATE"))

    # two cleared edits whose tool calls overlap, with their post-hooks finishing in reverse order
    other = os.path.join(root, "revived", "MANIFEST.in")
    cli("clear", "revived/README.md", "--reason", "parallel edit A")
    cli("clear", "revived/MANIFEST.in", "--reason", "parallel edit B")
    rc_a, _, _ = gate("fs_write", path=target, text="A\n")
    rc_b, _, _ = gate("fs_write", path=other, text="B\n")
    open(target, "w").write("A\n")
    open(other, "w").write("B\n")
    post("fs_write", path=other, text="B\n")
    post("fs_write", path=target, text="A\n")
    rows = [json.loads(l) for l in open(os.path.join(root, "board", "ledger.jsonl"))]
    cons = [r for r in rows if r["type"] == "CONSEQUENCE" and r.get("decision_seq") and r["path"] in ("revived/README.md", "revived/MANIFEST.in")]
    step("overlapping cleared edits finishing out of order raise no false violation",
         rc_a == 0 and rc_b == 0 and not [r for r in rows if r["type"] == "VIOLATION"] and len(cons) >= 2)

    cli("clear", "revived/README.md", "--reason", "edit 4 (fresh)")
    results_race = []

    def attempt():
        rc, _, _ = gate("fs_write", path=target, text="race")
        results_race.append(rc)

    ts = [threading.Thread(target=attempt) for _ in range(6)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    step("six concurrent uses of one clearance: exactly one succeeds", results_race.count(0) == 1,
         "allowed=%d denied=%d" % (results_race.count(0), results_race.count(2)))

    rc, _, err = gate("execute_bash", command="echo hacked > revived/README.md")
    step("shell write that names a governed path is denied", denied(rc, err, "SHELL_TOUCHES_GOVERNED"))
    rc, _, err = gate("execute_bash", command="cd revived && echo hacked > README.md")
    step("same write after a cd is denied", denied(rc, err, "SHELL_TOUCHES_GOVERNED"))
    rc, _, err = gate("execute_bash", command="cat revived/README.md")
    step("reading a governed file is allowed", rc == 0)
    rc, _, err = gate("createHook", id="board-gate")
    step("replacing the gate hook through the hook tool is denied", denied(rc, err, "FROZEN"))
    rc, _, err = gate("fs_write", path="/projects/.kiro/spike-canary.txt", text="x")
    step("writing into the Kiro config folder is denied", denied(rc, err, "FROZEN"))

    bypass = "d='re'+'vived'; open(d+'/README.md','a').write('bypass')"
    rc, _, err = gate("execute_bash", command='python3 -c "%s"' % bypass)
    step("KNOWN LIMIT: a path built at runtime passes the gate", rc == 0, "allowed, as documented")
    subprocess.run([PY, "-c", bypass], cwd=root)
    post("execute_bash", command='python3 -c "%s"' % bypass)
    rc, out, _ = sh(root, "board/verify.py")
    step("the drift check catches the bypassed edit afterwards", rc == 1 and "revived/README.md" in out)
    post("execute_bash", command="ls")
    rows = [json.loads(l) for l in open(os.path.join(root, "board", "ledger.jsonl"))]
    viol = [r for r in rows if r["type"] == "VIOLATION"]
    step("one violation row per distinct change, not one per call", len(viol) == 1, "%d row(s)" % len(viol))

    secret = "TopSecretValue12345"
    rc, _, _ = gate("execute_bash", command='curl -H "Authorization: Bearer %s" https://example.com/x; export API_KEY=%s' % (secret, secret))
    ledger_text = open(os.path.join(root, "board", "ledger.jsonl")).read()
    step("secrets in a shell command never reach the ledger", secret not in ledger_text and "[REDACTED]" in ledger_text)

    rc, _, err = sh(root, "board/gate.py", stdin="not json")
    step("garbage input to the gate fails closed", rc == 2)

    rc, out, _ = sh(root, "board/replay.py")
    step("replay re-derives every recorded decision", rc == 0 and "REPLAY OK" in out)
    print("\n" + "\n".join("   " + l for l in out.splitlines()) + "\n")

    path = os.path.join(root, "board", "ledger.jsonl")
    lines = open(path).read().splitlines()
    for i, ln in enumerate(lines):
        r = json.loads(ln)
        if r["type"] == "DECISION" and r["decision"] == "DENY":
            r["decision"] = "ALLOW"
            lines[i] = json.dumps(r, sort_keys=True)
            break
    open(path, "w").write("\n".join(lines) + "\n")
    rc, out, _ = sh(root, "board/replay.py")
    step("editing one recorded decision breaks replay", rc == 1 and "REPLAY FAILED" in out)

    ok = all(results)
    print("\n%d/%d steps behaved as expected" % (sum(results), len(results)))
    shutil.rmtree(tmp, ignore_errors=True)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
