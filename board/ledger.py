"""Append-only, hash-chained ledger (JSON lines) with an exclusive file lock."""
import fcntl
import json
import os
import time

from rules import ROOT, canonical, sha256_text

LEDGER = os.path.join(ROOT, "board", "ledger.jsonl")
ZERO = "0" * 64


def append(row_type, **fields):
    os.makedirs(os.path.dirname(LEDGER), exist_ok=True)
    with open(LEDGER, "a+", encoding="utf-8") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        f.seek(0)
        lines = [ln for ln in f.read().splitlines() if ln.strip()]
        prev = json.loads(lines[-1])["sha256"] if lines else ZERO
        row = {"seq": len(lines) + 1, "ts": time.time(), "type": row_type}
        row.update(fields)
        row["prev"] = prev
        row["sha256"] = sha256_text(canonical(row))
        f.write(json.dumps(row, sort_keys=True) + "\n")
        f.flush()
        os.fsync(f.fileno())
    return row


def read_all():
    if not os.path.exists(LEDGER):
        return []
    with open(LEDGER, "r", encoding="utf-8") as f:
        return [json.loads(ln) for ln in f.read().splitlines() if ln.strip()]


def verify_chain(rows=None):
    """Return a list of problems with the hash chain (empty when sound)."""
    rows = read_all() if rows is None else rows
    problems, prev = [], ZERO
    for i, r in enumerate(rows, 1):
        body = {k: v for k, v in r.items() if k != "sha256"}
        if r.get("seq") != i:
            problems.append("row %d: sequence number is %s" % (i, r.get("seq")))
        if r.get("prev") != prev:
            problems.append("row %d: broken link to previous row" % i)
        if sha256_text(canonical(body)) != r.get("sha256"):
            problems.append("row %d: hash mismatch (row was altered)" % i)
        prev = r.get("sha256")
    return problems
