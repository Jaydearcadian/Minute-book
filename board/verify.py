#!/usr/bin/env python3
"""Drift detection and consequence recording.

  verify.py --hook   PostToolUse hook: record CONSEQUENCE rows, log new VIOLATION rows. Never blocks.
  verify.py          standalone: print every file that differs from the accepted state, exit 1 if any.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import ledger  # noqa: E402
import store  # noqa: E402
from rules import ROOT, matches, sha256_file  # noqa: E402

BOARD_STATE = ["board/ledger.jsonl", "board/minutes/**", "board/clearances/**", "board/consumed/**"]
ALWAYS_IGNORE = ["**/__pycache__/**", "**/*.pyc", "**/.pytest_cache/**", "**/.DS_Store"]


def watched(rules):
    pats = list(rules.get("frozen", [])) + list(rules.get("controlled", []))
    pats = [p for p in pats if not p.startswith("/")]
    ignore = list(rules.get("ignore", [])) + ALWAYS_IGNORE + BOARD_STATE
    roots = sorted({p.split("/")[0] for p in pats if "*" not in p.split("/")[0]})
    found = {}
    for r in roots:
        top = os.path.join(ROOT, r)
        if os.path.isfile(top):
            walk = [(os.path.dirname(top), [], [os.path.basename(top)])]
        else:
            walk = os.walk(top)
        for dp, dns, fns in walk:
            dns[:] = [d for d in dns if d not in ("__pycache__", ".pytest_cache", ".git")]
            for fn in fns:
                rel = os.path.relpath(os.path.join(dp, fn), ROOT).replace(os.sep, "/")
                if matches(rel, pats) and not matches(rel, ignore):
                    found[rel] = sha256_file(os.path.join(ROOT, rel))
    return found


def accepted_state(rows):
    expected, flagged = {}, {}
    for r in rows:
        t = r["type"]
        if t == "BASELINE":
            expected, flagged = dict(r["files"]), {}
        elif t == "ACCEPT":
            for p, s in r["files"].items():
                if s is None:
                    expected.pop(p, None)
                else:
                    expected[p] = s
                flagged.pop(p, None)
        elif t == "CONSEQUENCE":
            expected[r["path"]] = r["post"]
            flagged.pop(r["path"], None)
        elif t == "VIOLATION":
            flagged[r["path"]] = r["actual"]
    return expected, flagged


def drift(rules, rows, only_new=True):
    expected, flagged = accepted_state(rows)
    current = watched(rules)
    out = []
    for p in sorted(set(expected) | set(current)):
        exp, act = expected.get(p), current.get(p)
        if exp == act:
            continue
        if only_new and flagged.get(p, "__none__") == (act or "MISSING"):
            continue
        out.append({"path": p, "expected": exp, "actual": act or "MISSING"})
    return out


def record_consequences(payload, rows):
    from gate import build_proposal
    tool = payload.get("tool_name")
    prop = build_proposal(payload)
    done = {r["decision_seq"] for r in rows if r["type"] == "CONSEQUENCE"}
    for t in prop["targets"]:
        for r in reversed(rows):
            if (r["type"] == "DECISION" and r["decision"] == "ALLOW" and r.get("clearance")
                    and r["tool"] == tool and r["seq"] not in done
                    and any(x["path"] == t["path"] for x in r["inputs"]["proposal"]["targets"])):
                post = sha256_file(os.path.join(ROOT, t["path"])) if not t["path"].startswith("/") else t["pre"]
                ledger.append("CONSEQUENCE", path=t["path"], post=post, clearance=r["clearance"],
                              decision_seq=r["seq"], tool=tool)
                break


def main():
    hook = "--hook" in sys.argv
    minute = store.latest_minute()
    if minute is None:
        if hook:
            sys.exit(0)
        print("no mandate published")
        sys.exit(1)
    rules = minute["rules"]
    if hook:
        try:
            payload = json.load(sys.stdin)
            rows = ledger.read_all()
            if payload.get("tool_name") != "execute_bash":
                record_consequences(payload, rows)
                rows = ledger.read_all()
            for d in drift(rules, rows):
                ledger.append("VIOLATION", path=d["path"], expected=d["expected"], actual=d["actual"],
                              tool=payload.get("tool_name"))
        except Exception as e:
            sys.stderr.write("drift check error (not blocking): %r\n" % (e,))
        sys.exit(0)
    found = drift(rules, ledger.read_all(), only_new=False)
    for d in found:
        print("DRIFT %s\n  accepted %s\n  actual   %s" % (d["path"], d["expected"], d["actual"]))
    print("OK: no drift" if not found else "%d file(s) differ from the accepted state" % len(found))
    sys.exit(1 if found else 0)


if __name__ == "__main__":
    main()
