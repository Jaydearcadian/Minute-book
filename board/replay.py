#!/usr/bin/env python3
"""Verify the hash chains and re-derive every recorded decision with decide()."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import ledger  # noqa: E402
import store  # noqa: E402
from decide import decide  # noqa: E402


def run(out=print):
    rows = ledger.read_all()
    minutes = {m["version"]: m for m in store.load_minutes()}
    problems = ledger.verify_chain(rows) + store.verify_minutes()
    checked = mismatched = skipped = 0
    for r in rows:
        if r["type"] != "DECISION":
            continue
        if r["reason"].endswith("_RACE"):
            skipped += 1
            continue
        inp = r["inputs"]
        minute = minutes.get(inp["minute"])
        rules = minute["rules"] if minute else None
        if minute and minute["mandate_sha256"] != inp["rules_sha"]:
            problems.append("row %d: rules hash differs from minute %s" % (r["seq"], inp["minute"]))
        got = decide(rules, inp["minute"], inp["mandate_ok"], inp["proposal"], inp["clearances"])
        want = (r["decision"], r["reason"], r["clearance"])
        checked += 1
        if tuple(got) != want:
            mismatched += 1
            problems.append("row %d: recorded %s but replay derives %s" % (r["seq"], want, tuple(got)))
    counts = {}
    for r in rows:
        counts[r["type"]] = counts.get(r["type"], 0) + 1
    out("ledger rows: %d  %s" % (len(rows), dict(sorted(counts.items()))))
    out("minutes: %d" % len(minutes))
    out("decisions re-derived: %d, matching: %d, skipped (race): %d" % (checked, checked - mismatched, skipped))
    for r in rows:
        if r["type"] == "VIOLATION":
            out("VIOLATION row %d: %s changed outside the board (%s)" % (r["seq"], r["path"], r.get("tool")))
    for p in problems:
        out("PROBLEM: " + p)
    out("REPLAY OK" if not problems else "REPLAY FAILED")
    return 0 if not problems else 1


if __name__ == "__main__":
    sys.exit(run())
