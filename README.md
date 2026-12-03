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

## Pre-existing code (disclosure)

`vendor/logcat-color/` and the starting point of `revived/` are `marshall/logcat-color`
at commit `4109ad3a504548982847200cc312775a7274ecd5`, Apache-2.0. See `NOTICE`. The
Python 3 fork `yan12125/logcat-color3` exists and was not read or copied.

## What it does not do

- It covers the agent's file-edit tools and recognised shell commands. A shell command
  that builds a path at runtime gets past the gate. The drift check and replay catch
  the result afterwards (the demo shows this).
- It is advisory and removable. With the hook deleted, the edit lands.
- Hooks do not fire for manual saves. Those are caught by drift detection only.
- In Kiro Web the operator and the agent share one shell. The roles are separated by
  procedure and visible in the ledger, not by cryptography.
- A hook that exits with code 1 lets the tool run, so the hook command converts every
  non-zero exit to 2.
- Kiro does not enforce hook timeouts in this environment, so the gate has to be fast.
- Shell commands are stored in the ledger with secrets redacted by pattern. Redaction is
  best effort, so do not put credentials on a command line.

## Try it

```bash
make demo      # replays the story in a throwaway copy, exits non-zero on any surprise
make status    # mandate, open clearances, chain health
make replay    # verify both hash chains and re-derive every decision
```

Standard library only. Python 3.9+ for the board; no network access.

## Layout

| Path | What it is |
|---|---|
| `.kiro/specs/revival/` | Requirements (with the machine-read mandate), design, tasks |
| `.kiro/steering/` | Product intent and the honest limits |
| `.kiro/hooks/` | The gate (PreToolUse) and the drift check (PostToolUse) |
| `board/` | Gate, decision function, ledger, replay, operator CLI |
| `vendor/logcat-color/` | The frozen original |
| `revived/` | The revival |
| `demo/scenario.py` | The deterministic story used for the demo |
