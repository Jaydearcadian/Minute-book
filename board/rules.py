"""Mandate extraction, hashing and path matching. Standard library only."""
import hashlib
import json
import os
import re

ROOT = os.path.realpath(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SPEC = os.path.join(ROOT, ".kiro", "specs", "revival", "requirements.md")
_BLOCK = re.compile(r"```mandate[ \t]*\n(.*?)\n```", re.S)
_RE_CACHE = {}


def canonical(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=True)


def sha256_text(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def sha256_file(path):
    """SHA-256 of a file's bytes, or None when the file does not exist."""
    try:
        with open(path, "rb") as f:
            return hashlib.sha256(f.read()).hexdigest()
    except (FileNotFoundError, IsADirectoryError):
        return None


def load_spec_rules(spec=SPEC):
    """Return (rules, sha256 of canonical rules) from the mandate block in the spec."""
    with open(spec, "r", encoding="utf-8") as f:
        text = f.read()
    m = _BLOCK.search(text)
    if not m:
        raise ValueError("no ```mandate block found in " + spec)
    rules = json.loads(m.group(1))
    return rules, sha256_text(canonical(rules))


def _compile(pattern):
    if pattern in _RE_CACHE:
        return _RE_CACHE[pattern]
    out, i = [], 0
    while i < len(pattern):
        if pattern.startswith("**/", i):
            out.append("(?:.*/)?")
            i += 3
        elif pattern.startswith("**", i):
            out.append(".*")
            i += 2
        elif pattern[i] == "*":
            out.append("[^/]*")
            i += 1
        elif pattern[i] == "?":
            out.append("[^/]")
            i += 1
        else:
            out.append(re.escape(pattern[i]))
            i += 1
    rx = re.compile("^" + "".join(out) + "$")
    _RE_CACHE[pattern] = rx
    return rx


def matches(path, patterns):
    return any(_compile(p).match(path) for p in patterns)


def to_rel(path, cwd=None):
    """Resolve symlinks and return a repo-relative POSIX path.

    Paths outside the repository are returned as absolute paths."""
    p = path if os.path.isabs(path) else os.path.join(cwd or os.getcwd(), path)
    p = os.path.realpath(p)
    if p == ROOT or p.startswith(ROOT + os.sep):
        return os.path.relpath(p, ROOT).replace(os.sep, "/")
    return p.replace(os.sep, "/")
