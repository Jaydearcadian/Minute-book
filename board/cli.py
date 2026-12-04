#!/usr/bin/env python3
"""Operator commands for the board.

  baseline                        accept the current state of every governed file
  accept PATH...                  accept the current state of specific files
  publish --reason TEXT           publish the spec's mandate block as the next minute
  clear PATH --reason TEXT        issue a single-use clearance for one edit of PATH
  redact --strings-file F --reason TEXT
                                  replace each string listed in F (one per line) with [REDACTED]
                                  in the ledger, re-hash the chain from the first changed row,
                                  and record a REDACT row. The strings never appear on the
                                  command line, so they never reach the ledger themselves.
  status                          show the mandate, open clearances and chain health
  verify                          list governed files that differ from the accepted state
  replay                          verify the chains and re-derive every decision
"""
import argparse
import fcntl
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import ledger  # noqa: E402
import replay  # noqa: E402
import store  # noqa: E402
import verify  # noqa: E402
from rules import ROOT, canonical, load_spec_rules, sha256_file, sha256_text, to_rel  # noqa: E402


def _need_minute():
    m = store.latest_minute()
    if m is None:
        sys.exit("no mandate published yet: run publish first")
    return m


def cmd_publish(a):
    rules, sha = load_spec_rules()
    m = store.latest_minute()
    if m and m["mandate_sha256"] == sha:
        print("mandate unchanged: still minute %d" % m["version"])
        return 0
    new = store.write_minute(rules, sha, a.reason)
    ledger.append("OPERATOR", action="publish", minute=new["version"], reason=a.reason, mandate_sha256=sha)
    spec_rel = to_rel(os.path.join(ROOT, ".kiro", "specs", "revival", "requirements.md"))
    ledger.append("ACCEPT", files={spec_rel: sha256_file(os.path.join(ROOT, spec_rel))}, why="publish minute %d" % new["version"])
    print("published minute %d (%s)" % (new["version"], sha[:12]))
    return 0


def cmd_baseline(a):
    m = _need_minute()
    files = verify.watched(m["rules"])
    ledger.append("BASELINE", files=files, minute=m["version"])
    print("baseline recorded for %d files" % len(files))
    return 0


def cmd_accept(a):
    _need_minute()
    files = {}
    for p in a.paths:
        rel = to_rel(p, os.getcwd())
        files[rel] = sha256_file(os.path.join(ROOT, rel))
    ledger.append("ACCEPT", files=files, why=a.reason or "operator accepted current contents")
    print("accepted %d file(s)" % len(files))
    return 0


def cmd_clear(a):
    m = _need_minute()
    rel = to_rel(a.path, os.getcwd())
    pre = sha256_file(os.path.join(ROOT, rel))
    c = store.issue_clearance(rel, m["version"], pre, a.reason)
    ledger.append("OPERATOR", action="clear", clearance=c["id"], path=rel, minute=m["version"],
                  pre_image=pre, reason=a.reason)
    print("clearance %s: %s, minute %d, pre-image %s" % (c["id"], rel, m["version"], (pre or "new file")[:12]))
    return 0


def _scrub(value, strings):
    if isinstance(value, str):
        for s in strings:
            value = value.replace(s, "[REDACTED]")
        return value
    if isinstance(value, list):
        return [_scrub(v, strings) for v in value]
    if isinstance(value, dict):
        return {k: _scrub(v, strings) for k, v in value.items()}
    return value


def cmd_redact(a):
    with open(a.strings_file, encoding="utf-8") as f:
        strings = [s.strip() for s in f if s.strip()]
    if not strings or any(len(s) < 4 for s in strings):
        sys.exit("redact: list at least one string of 4 or more characters")
    problems = ledger.verify_chain()
    if problems:
        sys.exit("redact: the chain is already broken, fix that first: " + problems[0])
    # Hold the board lock as well as the ledger's own: the drift check reads the ledger under
    # board/.lock, and without it it once saw a half-written ledger (rows 532-599).
    with open(os.path.join(ROOT, "board", ".lock"), "a+") as board_lock, open(ledger.LEDGER, "r+", encoding="utf-8") as f:
        fcntl.flock(board_lock, fcntl.LOCK_EX)
        fcntl.flock(f, fcntl.LOCK_EX)
        rows = [json.loads(ln) for ln in f.read().splitlines() if ln.strip()]
        changed, prev = [], ledger.ZERO
        for r in rows:
            body = {k: v for k, v in r.items() if k != "sha256"}
            new = _scrub(body, strings)
            if new != body:
                changed.append(r["seq"])
            if changed:  # from the first changed row on, every link and hash is recomputed
                new["prev"] = prev
                r.clear()
                r.update(new)
                r["sha256"] = sha256_text(canonical(new))
            prev = r["sha256"]
        if changed:
            f.seek(0)
            f.truncate()
            f.write("".join(json.dumps(r, sort_keys=True) + "\n" for r in rows))
            f.flush()
            os.fsync(f.fileno())
    if not changed:
        print("redact: nothing to redact")
        return 0
    ledger.append("REDACT", rows=changed, rehashed_from=changed[0], reason=a.reason)
    print("redacted %d row(s) %s; chain re-hashed from row %d" % (len(changed), changed, changed[0]))
    return 0


def cmd_status(a):
    m = store.latest_minute()
    if not m:
        print("no mandate published")
        return 1
    try:
        _, sha = load_spec_rules()
        ok = sha == m["mandate_sha256"]
    except Exception:
        ok = False
    print("mandate: minute %d, spec %s" % (m["version"], "matches" if ok else "DRIFTED"))
    open_c = [c for c in store.load_clearances() if c["status"] == "open"]
    print("open clearances: %d" % len(open_c))
    for c in open_c:
        print("  %s  %s  (minute %d)" % (c["id"], c["path"], c["minute"]))
    problems = ledger.verify_chain() + store.verify_minutes()
    print("chains: %s" % ("ok" if not problems else "; ".join(problems)))
    return 0 if ok and not problems else 1


def cmd_verify(a):
    sys.argv = ["verify.py"]
    verify.main()


def cmd_replay(a):
    return replay.run()


def main():
    ap = argparse.ArgumentParser(prog="board")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("publish"); p.add_argument("--reason", required=True); p.set_defaults(fn=cmd_publish)
    p = sub.add_parser("baseline"); p.set_defaults(fn=cmd_baseline)
    p = sub.add_parser("accept"); p.add_argument("paths", nargs="+"); p.add_argument("--reason"); p.set_defaults(fn=cmd_accept)
    p = sub.add_parser("clear"); p.add_argument("path"); p.add_argument("--reason", required=True); p.set_defaults(fn=cmd_clear)
    p = sub.add_parser("redact"); p.add_argument("--strings-file", required=True); p.add_argument("--reason", required=True); p.set_defaults(fn=cmd_redact)
    p = sub.add_parser("status"); p.set_defaults(fn=cmd_status)
    p = sub.add_parser("verify"); p.set_defaults(fn=cmd_verify)
    p = sub.add_parser("replay"); p.set_defaults(fn=cmd_replay)
    a = ap.parse_args()
    sys.exit(a.fn(a) or 0)


if __name__ == "__main__":
    main()
