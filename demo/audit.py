#!/usr/bin/env python3
"""Check this repository against the Kiroween 2026 rules and the organisers' submission checklist.

    python3 demo/audit.py          read-only; exit 1 if any automatic check fails

Sources: https://kiroween.devpost.com/rules and the posts at /updates (checked 2026-12-03).
Items that need a human (video, Devpost form) are printed as MANUAL and never fail the run."""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
results = []


def git(*args):
    p = subprocess.run(["git", *args], capture_output=True, text=True)
    return p.returncode, p.stdout.strip()


def check(label, ok, detail=""):
    results.append(ok)
    print("%-6s %s%s" % ("PASS" if ok else "FAIL", label, ("  -> " + detail) if detail else ""))


def manual(label):
    print("%-6s %s" % ("MANUAL", label))


def main():
    print("== Repository (rules: public GitHub repo, license, /.kiro at root, not ignored)")
    rc, out = git("ls-files", ".kiro")
    tracked = out.splitlines()
    for need in (".kiro/specs/", ".kiro/steering/", ".kiro/hooks/"):
        check("%s is committed" % need, any(f.startswith(need) for f in tracked))
    probes = [".kiro/hooks/x.json", ".kiro/specs/x.md", ".kiro/steering/x.md", ".kiro/settings/x.json", ".kiro"]
    ignored = [p for p in probes if git("check-ignore", "-q", p)[0] == 0]
    check(".kiro and its subfolders are not git-ignored", not ignored, ", ".join(ignored))
    check("LICENSE file present", os.path.isfile("LICENSE") and "Apache License" in open("LICENSE").read(2000))
    rc, remote = git("remote", "get-url", "origin")
    check("origin is a GitHub repository", rc == 0 and "github.com" in remote.replace("gateway.connections.autonomous-agents.kiro.dev/github", "github.com"), re.sub(r"https://[^/]+/", "", remote))
    rc, head = git("rev-parse", "HEAD")
    rc2, remote_head = git("ls-remote", "origin", "refs/heads/main")
    check("GitHub main equals local HEAD (everything pushed)", rc2 == 0 and remote_head.split()[:1] == [head], "local %s remote %s" % (head[:8], (remote_head.split() or ["?"])[0][:8]))
    rc, dirty = git("status", "--porcelain")
    dirty = [l for l in dirty.splitlines() if "board/ledger.jsonl" not in l and ".kiro/artifacts" not in l]
    check("no uncommitted changes besides the live ledger", not dirty, "; ".join(dirty[:4]))

    print("\n== Project (rules: new projects only, disclose pre-existing code, setup instructions)")
    rc, first = git("log", "--reverse", "--format=%ad", "--date=short")
    first = first.splitlines()[0] if first else "?"
    check("first commit is on or after 2026-10-30", first >= "2026-10-30", first)
    readme = open("README.md").read()
    notice = open("NOTICE").read()
    sha = "4109ad3a504548982847200cc312775a7274ecd5"
    check("README discloses the pre-existing code and its commit", "Pre-existing code" in readme and sha in readme)
    check("NOTICE carries the upstream attribution", "Marshall Culpepper" in notice and sha in notice)
    makefile = open("Makefile").read()
    check("README has run instructions and the Makefile targets they name exist",
          all(t in readme for t in ("make demo", "make test", "make replay")) and all(("%s:" % t) in makefile for t in ("demo", "test", "replay")))
    check("original is kept untouched under vendor/", os.path.isdir("vendor/logcat-color"))

    print("\n== Secrets (rules: never put API keys in the repo; check before you submit)")
    revs = git("rev-list", "--all")[1].split()
    # a credential is a name followed by a quoted or bare literal, not an identifier like "SECRET = re.compile"
    named = re.compile(r"(?i)(bearer\s+[A-Za-z0-9._\-]{20,}|(?:api[_-]?key|secret|password|token)\s*[=:]\s*[\"'][A-Za-z0-9._\-/+]{12,}[\"']|ghp_\w{10,}|github_pat_\w{10,}|AKIA[0-9A-Z]{12,}|-----BEGIN [A-Z ]*PRIVATE KEY)")
    longtok = re.compile(r"[A-Za-z0-9_\-]{30,}")
    hits = set()
    scanned = 0
    for rev in revs:
        for f in git("ls-tree", "-r", "--name-only", rev)[1].splitlines():
            if f.startswith("vendor/"):
                continue  # upstream code, scanned by its authors
            blob = subprocess.run(["git", "show", "%s:%s" % (rev, f)], capture_output=True).stdout.decode("utf-8", "replace")
            scanned += 1
            for m in named.finditer(blob):
                s = m.group(0)
                if "[REDACTED]" in s or "TopSecretValue" in s or "hunter2" in s:
                    continue  # fixtures from the redaction test
                hits.add((f, "named", s[:36]))
            # the token-shape heuristic is noise in lockfile integrity hashes and minified bundles;
            # the named patterns above still scan those files
            if f.endswith("package-lock.json") or f.startswith(("site/www/", "site-preview/")):
                continue
            for m in longtok.finditer(blob):
                s = m.group(0)
                if re.fullmatch(r"[0-9a-f]{30,}", s) or re.fullmatch(r"[a-z_]+", s):
                    continue
                if re.search(r"\d", s) and re.search(r"[A-Z]", s) and re.search(r"[a-z]", s) and "_" not in s and "-" not in s:
                    hits.add((f, "token-shaped", s[:36]))
    check("no secret-shaped strings in any commit (%d commits, %d file versions)" % (len(revs), scanned), not hits,
          "; ".join("%s %s %r" % h for h in sorted(hits)[:5]))
    for pat in (".env", "*.pem", "id_rsa"):
        pass
    tracked_all = git("ls-files")[1].splitlines()
    risky = [f for f in tracked_all if re.search(r"(^|/)\.env($|\.)|\.pem$|id_rsa|credentials", f) and not f.startswith("vendor/")]
    check("no .env, key or credentials files are tracked", not risky, ", ".join(risky))

    print("\n== Bypass suite (spec task 3)")
    p = subprocess.run([sys.executable, "demo/bypass_suite.py", "--check"], capture_output=True, text=True)
    tail = [l for l in p.stdout.splitlines() if l.startswith("FAIL") or "matches this run" in l]
    check("21 bypass attempts behave as recorded in evidence/bypass-suite.json", p.returncode == 0, "; ".join(tail[-3:]))

    print("\n== Board health")
    p = subprocess.run([sys.executable, "board/cli.py", "replay"], capture_output=True, text=True)
    check("ledger replay re-derives every decision", p.returncode == 0 and "REPLAY OK" in p.stdout, p.stdout.strip().splitlines()[-1] if p.stdout else p.stderr[:80])

    print("\n== Needs a human (organiser checklist, /updates 'Your Kiroween submission checklist')")
    for item in (
        "Video is under 3 minutes, public on YouTube, shows the project running, no music or trademarks you lack rights to",
        "Video shows a spec, a hook, or the steering docs on screen, and shows the project working in the first 10-15 seconds",
        "Devpost form: working app URL, category (Resurrection), bonus prizes, and a write-up of how Kiro was used",
        "Description names the Kiro features used and Kiro is in 'Built With'",
        "Repo About box shows the Apache-2.0 license (set description and topics by hand)",
        "Submit early: video uploads can take hours, edits are locked at 2026-12-04 14:00 PT",
    ):
        manual(item)

    failed = results.count(False)
    print("\n%d automatic checks, %d failed" % (len(results), failed))
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
