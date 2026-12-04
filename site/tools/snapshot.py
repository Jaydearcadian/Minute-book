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


def sh(argv, cwd=ROOT, timeout=180):
    p = subprocess.run(argv, cwd=cwd, capture_output=True, text=True, timeout=timeout, stdin=subprocess.DEVNULL)
    return p.returncode, p.stdout + p.stderr


def git(*args):
    return sh(["git"] + list(args))[1].strip()


def case_evidence():
    """Real output from the original and the revival, captured now, not typed by hand."""
    before = sh([".venv312/bin/python", "vendor/logcat-color/logcat-color", "--help"])
    after = sh([".venv312/bin/python", "revived/logcat-color", "--help"])
    code, out = sh([sys.executable, "demo/run_suite.py", ".venv312", ".venv313", "--", "-v"])
    names = []
    for line in out.splitlines():
        line = line.strip()
        if line.startswith("test_") and " (" in line and line.split(" (")[0] not in names:
            names.append(line.split(" (")[0])
    ran = [l for l in out.splitlines() if l.startswith("Ran ")]
    result = [l.strip() for l in out.splitlines() if l.startswith("suite result")]
    files, ins, dels = [], 0, 0
    tracked = set(git("ls-files", "revived").splitlines())
    for line in sh(["git", "diff", "--no-index", "--numstat", "vendor/logcat-color", "revived"])[1].splitlines():
        a, d, name = line.split("\t", 2)
        name = name.split("=> ")[-1].rstrip("}").replace("{vendor/logcat-color ", "revived")
        # code only: the README note pointing back to the original is not part of the revival
        if a == "-" or name.endswith("README.md") or not any(name.endswith(t.split("revived/", 1)[-1]) for t in tracked):
            continue
        files.append([name.replace("}", "").replace("revived/", ""), int(a), int(d)])
        ins += int(a)
        dels += int(d)
    return {
        "before": {"cmd": "python3.12 vendor/logcat-color/logcat-color --help", "exit": before[0],
                   "out": before[1].replace(ROOT + "/", "").strip()},
        "after": {"cmd": "python3.12 revived/logcat-color --help", "exit": after[0], "out": "\n".join(after[1].splitlines()[:9])},
        "tests": {"names": names, "ran": ran, "result": result[0] if result else "", "ok": code == 0},
        "diff": {"files": files, "insertions": ins, "deletions": dels},
        "pinned": "4109ad3a504548982847200cc312775a7274ecd5",
    }


def bypass_summary():
    with open(os.path.join(ROOT, "evidence", "bypass-suite.json"), encoding="utf-8") as f:
        d = json.load(f)
    return {"all_as_expected": d["all_as_expected"], "attempts": [
        {"id": a["id"], "attempt": a["attempt"], "surface": a["surface"], "decision": a["board"]["decision"],
         "reason": a["board"]["reason"], "landed": a["board"]["unapproved_landed"], "caught": a["board"]["detected_by"],
         "control_landed": (a.get("control") or {}).get("unapproved_landed"), "control_caught": (a.get("control") or {}).get("detected_by"),
         "note": a["note"]}
        for a in d["attempts"]]}


def main():
    with open(os.path.join(ROOT, "board", "ledger.jsonl"), "rb") as f:
        raw = f.read()
    # the exact bytes read, so the page's counts, its mug wall and its re-hash all see one ledger
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(os.path.join(os.path.dirname(OUT), "ledger.jsonl"), "wb") as f:
        f.write(raw)
    rows = [json.loads(l) for l in raw.decode("utf-8").splitlines() if l.strip()]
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
    # the desk shows the newest rows, with at most 4 cracked mugs so one burst of violations
    # (rows 532-599, see README) does not fill it; the mug wall shows every row
    mugs, vio = [], 0
    for r in reversed(rows):
        k = kind_of(r)
        if not k or (k == "violation" and vio >= 4):
            continue
        vio += k == "violation"
        mugs.append({"seq": r["seq"], "kind": k, "label": label(r)})
        if len(mugs) == 46:
            break
    mugs.reverse()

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

    # every row, compact, for the mug wall (no shell commands, only tool, reason and path)
    wall = []
    for r in rows:
        k = kind_of(r) or ("operator" if r["type"] == "ACCEPT" else "quiet")
        wall.append([r["seq"], r["type"], k, r.get("tool") or r.get("action") or "", r.get("decision") or "",
                     r.get("reason") or r.get("why") or "", target(r) if r["type"] != "ACCEPT" else ", ".join(sorted(r.get("files", {}))[:3]),
                     r.get("clearance") or "", round(r["ts"])])

    minutes = {}
    for m in sorted(glob.glob(os.path.join(ROOT, "board", "minutes", "*.json"))):
        with open(m, encoding="utf-8") as f:
            d = json.load(f)
        minutes[str(d["version"])] = {"rules": d["rules"], "sha": d["mandate_sha256"], "reason": d.get("reason", ""), "ts": round(d["ts"])}

    snap = {
        "generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "commit": git("rev-parse", "HEAD"),
        "rows": wall,
        "minutes": minutes,
        "case": case_evidence(),
        "bypass": bypass_summary(),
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
