#!/usr/bin/env python3
"""Drift detection and consequence recording.

  verify.py --hook   PostToolUse hook: record CONSEQUENCE rows, log new VIOLATION rows. Never blocks.
  verify.py          standalone: print every file that differs from the accepted state, exit 1 if any.
"""
import fcntl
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


def drift(rules, rows, only_new=True, current=None):
    expected, flagged = accepted_state(rows)
    if current is None:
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


def reconcile(rows, payload):
    """Attach a CONSEQUENCE row to every cleared edit that has happened but is not yet recorded.

    Tool calls can run in parallel, so one call's hook may see another call's file change
    before that call's own hook has run. A pending cleared edit is therefore reconciled when
    (a) this hook belongs to that very tool call, or (b) its target already matches the
    post-image the clearance approved. An edit that has not landed yet is left alone."""
    from gate import build_proposal
    tool = payload.get("tool_name")
    own = set()
    if tool != "execute_bash":
        own = {t["path"] for t in build_proposal(payload)["targets"]}
    done = {r["decision_seq"] for r in rows if r["type"] == "CONSEQUENCE"}
    for r in rows:
        if not (r["type"] == "DECISION" and r["decision"] == "ALLOW" and r.get("clearance") and r["seq"] not in done):
            continue
        for t in r["inputs"]["proposal"]["targets"]:
            p = t["path"]
            real = p if p.startswith("/") else os.path.join(ROOT, p)
            cur = sha256_file(real)
            exp = t.get("post")
            landed = (cur in exp) if exp is not None else (cur != t["pre"])
            finished_unchanged = r["tool"] == tool and p in own and cur == t["pre"]
            if landed or finished_unchanged:
                ledger.append("CONSEQUENCE", path=p, post=cur, clearance=r["clearance"],
                              decision_seq=r["seq"], tool=r["tool"])
                done.add(r["seq"])
                break


def hook_main(rules):
    payload = json.load(sys.stdin)
    with open(os.path.join(ROOT, "board", ".lock"), "a+") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        # Order matters. The gate writes its decision row BEFORE the tool runs, so any edit
        # visible on disk already has a decision row in the ledger. Looking at the files first
        # and the ledger second can therefore never see an edit that the ledger cannot explain.
        snapshot = watched(rules)
        reconcile(ledger.read_all(), payload)
        for d in drift(rules, ledger.read_all(), current=snapshot):
            now = sha256_file(os.path.join(ROOT, d["path"])) or "MISSING"
            if now != d["actual"]:
                continue  # changed again since the snapshot; a later hook run will judge it
            ledger.append("VIOLATION", path=d["path"], expected=d["expected"], actual=d["actual"],
                          tool=payload.get("tool_name"))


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
            hook_main(rules)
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
