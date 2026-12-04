#!/usr/bin/env python3
"""Bake the board's real state into the site: counts, replay result, ledger head, the newest
rows (one mug each), and a real deny-then-clear sequence for the hero to re-enact.

    python3 site/tools/snapshot.py      writes site/src/data/snapshot.json (read-only on board/)

Shell commands are never copied into the site, only the tool name and reason code."""
import glob
import json
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(os.path.dirname(HERE), "src", "data", "snapshot.json")


def kind_of(r):
    t = r["type"]
    if t == "VIOLATION":
        return "violation"
    if t == "OPERATOR":
        return "operator"
    if t == "DECISION":
        if r["decision"] == "DENY":
            return "deny"
        return "allow" if r.get("clearance") else "quiet"
    return None


def target(r):
    if r["type"] == "DECISION":
        ts = r["inputs"]["proposal"].get("targets") or []
        return ts[0]["path"] if ts else None
    return r.get("path")


def label(r):
    k = kind_of(r)
    if r["type"] == "DECISION":
        tool = r.get("tool") or r["inputs"]["proposal"]["tool"]
        p = target(r)
        return "%s · %s%s" % (tool, r["reason"], (" · " + p) if p else "")
    if r["type"] == "OPERATOR":
        if r.get("action") == "clear":
            return "clearance %s · %s" % (r["clearance"], r["path"])
        return "minute %s published" % r.get("minute")
    if k == "violation":
        return "changed outside the board · %s" % r["path"]
    return r["type"]


def main():
    with open(os.path.join(ROOT, "board", "ledger.jsonl"), encoding="utf-8") as f:
        rows = [json.loads(l) for l in f if l.strip()]
    rp = subprocess.run([sys.executable, "board/replay.py"], cwd=ROOT, capture_output=True, text=True)
    dec = [r for r in rows if r["type"] == "DECISION"]
    counts = {
        "rows": len(rows),
        "decisions": len(dec),
        "denied": sum(1 for r in dec if r["decision"] == "DENY"),
        "cleared": sum(1 for r in dec if r["decision"] == "ALLOW" and r.get("clearance")),
        "clearances": sum(1 for r in rows if r["type"] == "OPERATOR" and r.get("action") == "clear"),
        "violations": sum(1 for r in rows if r["type"] == "VIOLATION"),
        "minutes": len(glob.glob(os.path.join(ROOT, "board", "minutes", "*.json"))),
    }
    mugs = [{"seq": r["seq"], "kind": kind_of(r), "label": label(r)} for r in rows if kind_of(r)][-46:]

    # a real sequence: a DENY NO_CLEARANCE on a file, then the clearance for that file, then the cleared edit
    example = None
    clears = {r["clearance"]: r for r in rows if r["type"] == "OPERATOR" and r.get("action") == "clear"}
    for a in reversed(dec):
        if a["decision"] != "ALLOW" or not a.get("clearance"):
            continue
        p = target(a)
        c = clears.get(a["clearance"])
        if not p or not c:
            continue
        deny = next((r for r in reversed(dec) if r["seq"] < c["seq"] and r["decision"] == "DENY"
                     and r["reason"] == "NO_CLEARANCE" and target(r) == p), None)
        if deny:
            example = {"path": p,
                       "deny": {"seq": deny["seq"], "reason": deny["reason"], "tool": deny["tool"]},
                       "clear": {"seq": c["seq"], "id": c["clearance"], "pre": (c.get("pre_image") or "")[:8]},
                       "allow": {"seq": a["seq"], "reason": a["reason"], "tool": a["tool"]}}
            break
    if example is None:  # no same-file sequence yet: fall back to the latest of each, flagged
        d = next(r for r in reversed(dec) if r["decision"] == "DENY")
        a = next(r for r in reversed(dec) if r["decision"] == "ALLOW" and r.get("clearance"))
        c = clears[a["clearance"]]
        example = {"path": target(a), "mixed": True,
                   "deny": {"seq": d["seq"], "reason": d["reason"], "tool": d["tool"]},
                   "clear": {"seq": c["seq"], "id": c["clearance"], "pre": (c.get("pre_image") or "")[:8]},
                   "allow": {"seq": a["seq"], "reason": a["reason"], "tool": a["tool"]}}

    snap = {
        "generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "replay_ok": rp.returncode == 0 and "REPLAY OK" in rp.stdout,
        "replay_line": [l for l in rp.stdout.splitlines() if "re-derived" in l][:1],
        "head": {"seq": rows[-1]["seq"], "sha256": rows[-1]["sha256"]},
        "counts": counts,
        "mugs": mugs,
        "example": example,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(snap, f, indent=1)
    print(json.dumps({k: snap[k] for k in ("replay_ok", "head", "counts", "example")}, indent=1))


if __name__ == "__main__":
    main()
