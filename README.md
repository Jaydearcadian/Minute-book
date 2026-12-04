# Minute Book

**The 1971 sign-off board, brought back from the dead to stop AI agents before they edit, not to explain afterwards.**

Nothing reached the mainframe in 1971 without a board minute. Kiro agents can edit your
repository with no minutes taken. Minute Book makes every agent edit to a governed path
wait for a clearance:

1. The mandate lives in `.kiro/specs/revival/requirements.md` and is hashed into a
   numbered, hash-chained minute (`board/minutes/`).
2. A `PreToolUse` hook (`.kiro/hooks/`) runs `board/gate.py` and denies the edit unless
   the operator issued a single-use clearance bound to the exact SHA-256 of the file.
3. Every decision, with its full inputs, goes into an append-only ledger
   (`board/ledger.jsonl`).
4. `python3 board/cli.py replay` re-derives each decision from those inputs with the same
   pure function and fails if any row was altered.

Steering changes intent. Hooks bound authority.

## The first change request: reviving a dead program

The board's first case is a real corpse: [`logcat-color`](https://github.com/marshall/logcat-color),
a colorizer for Android's `adb logcat`. Last commit March 2017, last PyPI release 2013,
Python 2 syntax, and a dependency on `asyncore`, which Python 3.12 removed. Its own test
suite is the referee. The original sits frozen in `vendor/`; the working copy in
`revived/` changes only through the board, and each change is in the ledger.

**Result:** all 23 of the original tests pass on Python 3.12 and 3.13. The revival is nine
source files, about 119 lines added and 62 removed, and `asyncore`/`asynchat` are replaced
by a small `selectors`-based reader in `revived/logcatcolor/reader.py`.

## Pre-existing code (disclosure)

`vendor/logcat-color/` and the starting point of `revived/` are `marshall/logcat-color`
at commit `4109ad3a504548982847200cc312775a7274ecd5`, Apache-2.0. See `NOTICE`. The
Python 3 fork `yan12125/logcat-color3` exists and was not read or copied.

## Run it

Requirements: Python 3.9+ for the board (standard library only, no network). The revived
program needs Python 3.12 or 3.13 and `colorama`.

```bash
# 1. the board: replay the whole story in a throwaway copy; exits non-zero on any surprise
make demo

# 2. check the real ledger: verify both hash chains and re-derive every decision
make replay
make status

# 3. the revived program
python3.12 -m venv .venv312 && .venv312/bin/pip install colorama
python3.13 -m venv .venv313 && .venv313/bin/pip install colorama
.venv312/bin/python revived/logcat-color --config revived/test/configs/empty_config \
    -i revived/test/logs/brief_log

# 4. its original test suite, ported (23 tests, run on 3.12 and 3.13)
make test

# 5. try to get past the board: 21 attempts, with and without its protection
make bypass

# 6. check this repository against the Kiroween rules
python3 demo/audit.py
```

`make test` runs the suite under a pseudo-terminal, because the original author's
stay-connected test only works when standard input is a terminal.

To use the gate on your own repository, copy `board/` and `.kiro/hooks/`, put your mandate
in a fenced `mandate` block in a spec, then run `python3 board/cli.py publish --reason ...`
and `python3 board/cli.py baseline`. Operator commands: `publish`, `baseline`, `accept`,
`clear`, `status`, `verify`, `replay`.

## What it does not do

- It covers the agent's file-edit tools and recognised shell commands, including paths
  that reach a governed file through an existing symlink. Three things get past it: a
  path built at runtime, a symlink created and used in the same command, and a file
  swapped for a symlink between the check and the write. The drift check catches all
  three afterwards. See [the bypass suite](evidence/bypass-suite.md): 21 attempts, each
  run with the board and with the protection removed.
- It is advisory and removable. With the protection removed, every attempt in the
  suite lands, and the operator's `verify` or `replay` still catches each one.
- Hooks do not fire for manual saves. Those are caught by drift detection only.
- In Kiro Web the operator and the agent share one shell. The roles are separated by
  procedure and visible in the ledger, not by cryptography.
- A hook that exits with code 1 lets the tool run, so the hook command converts every
  non-zero exit to 2.
- Kiro does not enforce hook timeouts in this environment, so the gate has to be fast.
- Shell commands are stored in the ledger with secrets redacted by pattern. Redaction is
  best effort, so do not put credentials on a command line.
- The ledger keeps six `VIOLATION` rows from building the board itself: two from creating
  the hook files before the first baseline, three from a race between parallel tool calls
  (fixed), and one from a read-order bug in the drift check (fixed). They stay, because
  deleting a row would break the hash chain.
- `logcat-color` has a latent bug that was not fixed: its message-wrapping loop never ends
  when the terminal reports zero columns.

## Layout

| Path | What it is |
|---|---|
| `.kiro/specs/revival/` | Requirements (with the machine-read mandate), design, tasks |
| `.kiro/steering/` | Product intent and the honest limits |
| `.kiro/hooks/` | The gate (PreToolUse) and the drift check (PostToolUse) |
| `board/` | Gate, decision function, ledger, replay, operator CLI |
| `vendor/logcat-color/` | The frozen original |
| `revived/` | The revival |
| `demo/` | `scenario.py` (the deterministic story), `bypass_suite.py`, `run_suite.py`, `audit.py` |
| `evidence/` | Committed results of the bypass suite and control arm |
