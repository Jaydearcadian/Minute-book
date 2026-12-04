# Minute Book

Minute Book brings a dead piece of technology back to life: the change-control board that
guarded company mainframes in the 1970s. This time it guards your code from Kiro's AI
assistant. A person signs off each change to a protected file, and every request goes into
a logbook that anyone can check.

The board's first job was to bring back a second dead thing: `logcat-color`, a Python 2
program last updated in 2017.

- **Live site:** https://minute-book-board.vercel.app (try the gate in your browser; mirror on
  [GitHub Pages](https://jaydearcadian.github.io/Minute-book/))
- **Video:** [video link: add after upload]
- **Built for:** Kiroween 2026, Resurrection category

## What we brought back

### 1. The change-control board (1970s)

When a company ran on one mainframe, a bad change could stop the business, so nobody
changed it on their own. A change-control board met, approved each change, recorded it in
numbered minutes and kept a log. Most software teams have since replaced the meeting with
code review and automated tests.

AI coding assistants bring the old problem back. The assistant in Kiro can edit files and
run commands on its own, so a change can land before anyone has looked at it. Minute Book
rebuilds the board's paperwork as software that Kiro runs before every action:

| On the 1970s board | In Minute Book |
|---|---|
| The written rules for what may change | A list of protected files in the project's spec (the *mandate*) |
| Numbered minutes | Each published version of the rules, numbered and fingerprinted |
| A signature for each change | A *clearance*: permission from a person to edit one file, once |
| The change log | A logbook (the *ledger*) where each entry is linked to the one before |

Here is what happens when the assistant tries to edit a protected file:

1. Kiro runs our check before the edit happens. The check finds no clearance, so it
   refuses, and the assistant sees the reason (for example `NO_CLEARANCE`).
2. A person issues a clearance for that one file.
3. The assistant tries again. The check finds the clearance, allows the edit and marks the
   clearance as used.
4. Every step goes into the logbook. If anyone edits an old entry, the check that reads the
   logbook fails at that entry.

### 2. A dead program: logcat-color (2017)

To test the board on real work, we used it to revive
[`logcat-color`](https://github.com/marshall/logcat-color). Android developers used it to
colour their phone's log output so they could read it. Its last commit was in March 2017. It
was written for Python 2 and depends on `asyncore`, which Python 3.12 removed, so it no
longer starts.

The original is kept unchanged in `vendor/`. The working copy in `revived/` could only
change through the board, and every change is in the logbook.

**Result:** all 23 of the program's original tests pass on Python 3.12 and 3.13. The
revival changed nine code files, adding about 119 lines and removing 62. The biggest change
replaces `asyncore` with a small reader built on `selectors`, in
`revived/logcatcolor/reader.py`.

## How it works

This section is for engineers. The words are explained in [Words used here](#words-used-here).

```mermaid
flowchart LR
  A[Assistant wants to edit a file<br/>or run a command] --> H[PreToolUse hook<br/>.kiro/hooks/board-gate.json]
  H --> G[board/gate.py collects the inputs:<br/>rules, file hash, clearances]
  G --> D[board/decide.py<br/>pure function]
  D -->|ALLOW| T[Tool runs]
  D -->|DENY + reason code| X[Tool is blocked, exit 2]
  G --> L[(board/ledger.jsonl<br/>hash-chained)]
  T --> P[PostToolUse hook<br/>board-drift.json]
  P -->|file changed without a clearance| V[VIOLATION entry]
  V --> L
```

1. **Rules.** The rules live in a fenced `mandate` block in
   `.kiro/specs/revival/requirements.md`. They list *frozen* paths (never editable),
   *controlled* paths (editable with a clearance) and the shell commands that are always
   allowed. Nothing else grants permission, including steering files.
2. **Minutes.** `python3 board/cli.py publish` hashes the rules into a numbered minute in
   `board/minutes/`, chained to the previous one. If the spec's rules no longer match the
   latest minute, every protected edit is refused with `MANDATE_DRIFT`.
3. **Clearances.** `python3 board/cli.py clear PATH --reason "..."` issues a clearance bound
   to the file's current SHA-256. The gate allows exactly one edit whose starting file
   matches that hash, then moves the clearance to `board/consumed/`.
4. **Ledger.** Every decision is appended to `board/ledger.jsonl` with the full inputs that
   produced it, its own hash and the previous entry's hash.
5. **Replay.** `python3 board/cli.py replay` checks both hash chains and runs `decide()`
   again on every stored input. It fails if any recorded answer differs or any entry was
   changed.
6. **Drift check.** After each tool call, `board/verify.py` compares protected files with
   their last approved hashes and records anything that changed without a clearance.

The board uses only the Python standard library and makes no network calls.

## Try it

**In your browser.** On the [live site](https://minute-book-board.vercel.app), "Try
it" runs the same decision function as the hook, rewritten in JavaScript. "Check it yourself",
in the logbook section, runs three checks on the logbook you choose (the page's copy, the
current one on GitHub, or a file of your own):

1. every entry's hash is right and links to the entry before it;
2. every recorded decision comes out the same when the rules run again, the same job as
   `make replay`;
3. the page's copy matches the logbook you chose, entry for entry.

The site's build fails unless the JavaScript gives the same hash and the same decision as the
Python for every entry in the logbook.

**On your machine.** You need Python 3.9 or later for the board. The revived program needs
Python 3.12 or 3.13 and `colorama`.

```bash
# replay the whole story in a throwaway copy; exits non-zero on any surprise
make demo

# check the real logbook: both hash chains, and every decision re-derived
make replay
make status

# set up the revived program
python3.12 -m venv .venv312 && .venv312/bin/pip install colorama
python3.13 -m venv .venv313 && .venv313/bin/pip install colorama
.venv312/bin/python revived/logcat-color --config revived/test/configs/empty_config \
    -i revived/test/logs/brief_log

# the program's original 23 tests, on 3.12 and 3.13
make test

# 21 attempts to get past the board, with and without its protection
make bypass

# check this repository against the Kiroween rules
python3 demo/audit.py
```

`make test` runs the tests in a pseudo-terminal, because one of the original author's tests
only works when standard input is a terminal.

## Use it on your own repository

1. Copy `board/` and `.kiro/hooks/` into your repository.
2. Put your rules in a fenced `mandate` block in a spec (see
   `.kiro/specs/revival/requirements.md` for the format).
3. Run `python3 board/cli.py publish --reason "first rules"`, then
   `python3 board/cli.py baseline`.
4. Issue clearances with `python3 board/cli.py clear PATH --reason "..."`.

Operator commands: `publish`, `baseline`, `accept`, `clear`, `redact`, `status`, `verify`, `replay`.

## What it cannot do

- **Some shell tricks get past the gate.** It reads file paths in the assistant's file
  tools and in recognised shell commands, including paths that reach a protected file
  through an existing symlink. Three things get past it: a path the command builds while it
  runs, a symlink created and used in the same command, and a file swapped for a symlink
  between the check and the write. The drift check records all three afterwards. See
  [the bypass suite](evidence/bypass-suite.md).
- **Anyone with the repository can switch it off** by deleting the hooks. With the
  protection removed, every attempt in the bypass suite gets through, and `verify` or
  `replay` still finds each one.
- **The assistant could approve itself.** In Kiro Web the person and the assistant share
  one terminal, so nothing technical stops the assistant from running the `clear` command.
  Every clearance is written to the logbook, where a reviewer can see it.
- **A crash must not count as yes.** Kiro lets the action run if a hook exits with code 1,
  so the hook command turns every error into exit code 2, which blocks.
- **The gate has to be fast.** Kiro did not enforce hook timeouts in this environment.
- **Edits by hand are not blocked.** Hooks run for the assistant's actions, not for a
  person saving a file. Those edits show up only in the drift check.
- **Shell commands are stored in the logbook** with secrets removed by pattern matching.
  That is best effort, so do not put credentials on a command line.
- **The logbook keeps 73 `VIOLATION` entries, all from building the board itself.** Six are
  early: two from creating the hook files before the first baseline, three from a timing bug
  when tool calls ran in parallel (fixed), and one from a bug in the order the drift check read
  its files (fixed). The other 67 (entries 532 to 599) are false alarms: the `redact` command
  rewrote the logbook while the drift check was reading it, so the check saw no record of any
  file and flagged every one. `redact` now holds the board's lock (fixed). The entries stay.
- **One entry was redacted.** A search command put the first 15 characters of a GitHub token
  into entry 507. `python3 board/cli.py redact` replaced them with `[REDACTED]`, re-hashed the
  chain from entry 507 on, and recorded a `REDACT` entry saying so. That entry was never pushed
  before the redaction. Redaction is the one way the operator can rewrite the logbook, and it
  is always on the record.
- **One bug in `logcat-color` stayed:** its line-wrapping loop never ends when the terminal
  reports zero columns. It is in the original, and the revival leaves it alone.

## What's in this repository

Start with the first three rows.

| Path | What it is |
|---|---|
| `board/` | The board itself: the gate, the decision function, the logbook and the operator commands. See [`board/README.md`](board/README.md) |
| `.kiro/` | Kiro configuration: the spec with the rules, steering files and the two hooks |
| `revived/` | `logcat-color` brought back to life, changed only through the board |
| `vendor/logcat-color/` | The original program, frozen. The board refuses every edit here |
| `demo/` | Scripts that replay the story, attack the board, run the tests and audit the repository. See [`demo/README.md`](demo/README.md) |
| `evidence/` | The recorded results of the 21 bypass attempts |
| `site/` | Source of the website. See [`site/README.md`](site/README.md) |
| `index.html`, `404.html` | Send visitors of GitHub Pages to the built site in `site/www/` |
| `Makefile` | Shortcuts for the commands in [Try it](#try-it) |
| `NOTICE`, `LICENSE` | Credit for the original program, and the Apache-2.0 licence |

## Words used here

| Word | Meaning |
|---|---|
| Assistant, agent | The AI in Kiro that writes code and runs commands |
| Hook | A program Kiro runs before (`PreToolUse`) or after (`PostToolUse`) each assistant action. A `PreToolUse` hook that exits with code 2 blocks the action |
| Protected file | A *controlled* path that needs a clearance, or a *frozen* path that can never change |
| Mandate | The list of rules, kept in a fenced `mandate` block in the spec |
| Minute | A published, numbered and hashed copy of the mandate |
| Clearance | Permission from a person to edit one file once, bound to the file's current hash |
| Hash | A SHA-256 fingerprint. Change one character of the input and the hash changes |
| Ledger | The logbook, `board/ledger.jsonl`. Each entry holds the previous entry's hash |
| Replay | Running `decide()` again on every stored input to confirm every recorded answer |
| Drift | A protected file that changed without a clearance, recorded as a `VIOLATION` |
| Operator | The person who publishes rules and issues clearances |

## How Kiro was used

- **Spec** (`.kiro/specs/revival/`): requirements, design and tasks for the revival.
  `requirements.md` also holds the mandate that the gate reads.
- **Steering** (`.kiro/steering/`): `product.md` tells the assistant what the project is and
  to ask for clearances, and `limits.md` makes it state these limits plainly.
- **Hooks** (`.kiro/hooks/`): `board-gate.json` (`PreToolUse`) blocks edits and shell
  commands that the rules refuse. `board-drift.json` (`PostToolUse`) records changes that
  happened without a clearance.

## Pre-existing code

`vendor/logcat-color/` and the starting point of `revived/` are `marshall/logcat-color` at
commit `4109ad3a504548982847200cc312775a7274ecd5`, licensed Apache-2.0. See `NOTICE`. A
Python 3 fork, `yan12125/logcat-color3`, exists. We did not read or copy it.

Everything else in this repository was written for Kiroween 2026 and is licensed Apache-2.0.
