"""Minutes and clearances on disk. A clearance is consumed by an atomic rename."""
import glob
import json
import os
import time
import uuid

from rules import ROOT, canonical, sha256_text

BOARD = os.path.join(ROOT, "board")
MIN_DIR = os.path.join(BOARD, "minutes")
CLR_DIR = os.path.join(BOARD, "clearances")
CON_DIR = os.path.join(BOARD, "consumed")
ZERO = "0" * 64


def _ensure():
    for d in (MIN_DIR, CLR_DIR, CON_DIR):
        os.makedirs(d, exist_ok=True)


def load_minutes():
    out = []
    for p in sorted(glob.glob(os.path.join(MIN_DIR, "*.json"))):
        with open(p, "r", encoding="utf-8") as f:
            out.append(json.load(f))
    return out


def latest_minute():
    ms = load_minutes()
    return ms[-1] if ms else None


def write_minute(rules, mandate_sha, reason):
    _ensure()
    ms = load_minutes()
    version = len(ms) + 1
    body = {
        "version": version,
        "mandate_sha256": mandate_sha,
        "rules": rules,
        "reason": reason,
        "ts": time.time(),
        "prev": ms[-1]["sha256"] if ms else ZERO,
    }
    body["sha256"] = sha256_text(canonical(body))
    path = os.path.join(MIN_DIR, "%04d.json" % version)
    with open(path, "x", encoding="utf-8") as f:
        json.dump(body, f, indent=2, sort_keys=True)
        f.write("\n")
    return body


def verify_minutes():
    """Return a list of problems with the minute chain (empty when sound)."""
    problems, prev = [], ZERO
    for m in load_minutes():
        body = {k: v for k, v in m.items() if k != "sha256"}
        if sha256_text(canonical(body)) != m["sha256"]:
            problems.append("minute %s: hash mismatch" % m["version"])
        if m["prev"] != prev:
            problems.append("minute %s: broken link to previous minute" % m["version"])
        if sha256_text(canonical(m["rules"])) != m["mandate_sha256"]:
            problems.append("minute %s: rules do not match mandate hash" % m["version"])
        prev = m["sha256"]
    return problems


def load_clearances(paths=None):
    _ensure()
    out = []
    for status, d in (("open", CLR_DIR), ("consumed", CON_DIR)):
        for p in sorted(glob.glob(os.path.join(d, "*.json"))):
            with open(p, "r", encoding="utf-8") as f:
                c = json.load(f)
            c["status"] = status
            if paths is None or c["path"] in paths:
                out.append(c)
    return out


def issue_clearance(path, minute, pre_image, reason):
    _ensure()
    cid = uuid.uuid4().hex[:12]
    body = {"id": cid, "path": path, "minute": minute, "pre_image": pre_image, "reason": reason, "ts": time.time()}
    with open(os.path.join(CLR_DIR, cid + ".json"), "x", encoding="utf-8") as f:
        json.dump(body, f, indent=2, sort_keys=True)
        f.write("\n")
    return body


def consume(cid):
    """Atomically move a clearance to consumed/. Returns False if someone else got it."""
    _ensure()
    try:
        os.rename(os.path.join(CLR_DIR, cid + ".json"), os.path.join(CON_DIR, cid + ".json"))
        return True
    except FileNotFoundError:
        return False
