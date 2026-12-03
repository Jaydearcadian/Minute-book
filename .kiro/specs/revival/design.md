# Design: LAZARUS LEDGER

## Overview

Python 3 standard library only. No network. One decision function used by both the
live hook and the replay, so a recorded decision can always be re-derived.

```
agent tool call
   |
   v
PreToolUse hook --> board/gate.py --> decide(rules, proposal, clearances) --> ALLOW / DENY
                         |                         ^
                         v                         | same pure function
                  board/ledger.jsonl  <------  board/replay.py
                         ^
PostToolUse hook --> board/verify.py --hook   (CONSEQUENCE rows, VIOLATION rows)

operator (human role):  python3 board/cli.py publish | clear | status | replay
```

## Components

| File | Responsibility |
|---|---|
| `board/rules.py` | Extract the mandate block from this spec, canonicalise and hash it, glob matching. |
| `board/decide.py` | The pure decision function. No I/O. |
| `board/ledger.py` | Append-only, hash-chained JSONL with a file lock. |
| `board/gate.py` | PreToolUse entry point. Builds the proposal, calls `decide`, consumes a clearance, writes the ledger, exits 0 or 2. |
| `board/verify.py` | PostToolUse entry point and standalone drift check. |
| `board/replay.py` | Chain verification and decision re-derivation. |
| `board/cli.py` | Operator commands. |

## Data

- **Minute** `board/minutes/0001.json`: `{version, mandate_sha256, rules, reason, prev, ts, sha256}`.
- **Clearance** `board/clearances/<id>.json`: `{id, path, minute, pre_image, reason, ts}`.
  Consumed clearances move to `board/consumed/` by `os.rename`.
- **Ledger row**: `{seq, ts, type, tool, inputs, decision, reason, prev, sha256}` where
  `type` is `BASELINE | DECISION | CONSEQUENCE | VIOLATION | OPERATOR`.

## Decision function

```
decide(rules, minute_version, mandate_ok, proposal, clearances) -> (decision, reason, clearance_id?)
```

1. `mandate_ok` false -> DENY `MANDATE_DRIFT`.
2. File tools: for each target path, in order: frozen -> DENY `FROZEN`; controlled ->
   look for a clearance; otherwise ALLOW.
3. Shell: an operator command or a single simple read-only/test command is allowed.
   Anything else that references a frozen or controlled path is denied
   `SHELL_TOUCHES_GOVERNED`.

## Error handling

`gate.py` wraps everything in try/except and exits 2. The hook command wraps the
interpreter call and maps any exit other than 0 to 2 (see R6).

## Known limits

See R7. The hook runtime does not enforce hook timeouts, so the gate must be fast and
must never block on I/O it does not need.
