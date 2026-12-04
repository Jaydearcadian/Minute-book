# board/

The board: it decides whether each assistant action may go ahead and keeps the logbook.
Python standard library only, no network calls.

| File | What it does |
|---|---|
| `gate.py` | Run by the `PreToolUse` hook before every file edit and shell command. Collects the inputs (rules, the file's current hash, open clearances), asks `decide.py`, writes the decision to the ledger and exits 2 to block |
| `decide.py` | The decision function. Pure: no file, network or clock access, so the same inputs always give the same answer and every recorded decision can be checked again |
| `rules.py` | Reads the `mandate` block from the spec, hashes it and matches paths against its patterns |
| `store.py` | Minutes and clearances on disk. Using a clearance moves it from `clearances/` to `consumed/` in one rename, so it cannot be used twice |
| `ledger.py` | Appends entries to `ledger.jsonl`. Each entry holds the previous entry's hash and its own |
| `verify.py` | The drift check, run by the `PostToolUse` hook. Records the new hash after a cleared edit, and a `VIOLATION` for any protected file that changed without one |
| `replay.py` | Checks both hash chains and runs `decide()` again on every stored decision |
| `cli.py` | The operator's commands: `publish`, `baseline`, `accept`, `clear`, `redact`, `status`, `verify`, `replay`. `redact` replaces listed strings (read from a file, never the command line) with `[REDACTED]`, re-hashes the chain and records a `REDACT` entry |

| Data | What it holds |
|---|---|
| `minutes/` | Published rules, one numbered and hashed file per version |
| `clearances/` | Clearances that have been issued and not used yet |
| `consumed/` | Clearances that have been used |
| `ledger.jsonl` | The logbook: one JSON entry per line, hash-chained |

The board's own data is frozen by its rules, and its Python files are controlled, so the
assistant cannot change the board without a clearance either.

Common commands, run from the repository root:

```bash
python3 board/cli.py status                                  # current minute, open clearances
python3 board/cli.py clear revived/README.md --reason "why"  # allow one edit to one file
python3 board/cli.py replay                                  # re-check every decision
```
