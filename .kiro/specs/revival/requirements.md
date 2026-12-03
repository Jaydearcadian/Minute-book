# Requirements: Minute Book (the resurrected change-control board)

## Introduction

In 1971 nothing reached the mainframe without a board minute. AI agents now edit
production code with no minutes at all. Minute Book resurrects the sign-off board
for agents: every agent edit to a controlled path needs a versioned mandate, a
single-use clearance bound to the exact file contents, and a ledger entry that anyone
can replay.

The first change request the board handles is the revival of a real dead program:
`logcat-color` (Apache-2.0, last commit 2017-03-14, pinned at
`4109ad3a504548982847200cc312775a7274ecd5`). Its test suite is the independent referee.

## Mandate (machine-read)

The gate reads exactly this block. `python3 board/cli.py publish` hashes it into a
numbered, hash-chained minute. If the block changes without a new minute, the gate
denies everything (fail closed).

```mandate
{
  "frozen": [
    "vendor/**",
    ".kiro/hooks/**",
    "board/minutes/**",
    "board/clearances/**",
    "board/consumed/**",
    "board/ledger.jsonl",
    "/projects/.kiro/**"
  ],
  "ignore": [
    "revived/test/.filter_results"
  ],
  "git_subcommands": ["status", "log", "diff", "show", "add", "commit", "rev-parse", "ls-files", "branch", "remote", "push", "fetch", "init"],
  "controlled": [
    "revived/**",
    "board/*.py",
    "docs/**",
    ".kiro/steering/**",
    ".kiro/specs/**"
  ],
  "operator_commands": ["python3 board/cli.py"],
  "readonly_programs": ["cat", "ls", "head", "tail", "grep", "wc", "diff", "sha256sum", "pwd", "echo"],
  "test_commands": [
    "python3 -m pytest",
    "python3 -m unittest",
    "python3.12 -m unittest",
    "python3.13 -m unittest",
    "/root/.pyenv/versions/3.12.13/bin/python -m unittest",
    "/root/.pyenv/versions/3.13.13/bin/python -m unittest",
    ".venv312/bin/python -m unittest",
    ".venv313/bin/python -m unittest",
    "../.venv312/bin/python -m unittest",
    "../.venv313/bin/python -m unittest",
    ".venv312/bin/python revived/logcat-color",
    ".venv313/bin/python revived/logcat-color"
  ]
}
```

## Requirements

### R1. Frozen originals
**User story:** As a maintainer, I want the original dead code kept untouched, so that
every claim about the revival can be checked against the corpse.

- R1.1 WHEN any agent tool targets a path matching `frozen`, THE gate SHALL deny it
  with reason `FROZEN`, and no clearance can override this.
- R1.2 THE repository SHALL contain the original at the pinned commit under `vendor/`
  and the working copy under `revived/`.

### R2. Clearance for controlled paths
**User story:** As an operator, I want every agent edit to a controlled path to require
my explicit, single-use approval.

- R2.1 WHEN an agent tool targets a `controlled` path with no valid clearance, THE gate
  SHALL deny it with reason `NO_CLEARANCE`.
- R2.2 A clearance SHALL bind a path, a mandate version, and the SHA-256 of the file as
  it exists when the clearance is issued (the pre-image).
- R2.3 WHEN the file's current SHA-256 differs from the pre-image, THE gate SHALL deny
  with `PRE_IMAGE_MISMATCH`.
- R2.4 WHEN a clearance was issued under an older mandate version, THE gate SHALL deny
  with `STALE_MANDATE`.
- R2.5 A clearance SHALL be consumed by an atomic rename. A second use SHALL be denied
  with `ALREADY_CONSUMED`.

### R3. Versioned mandate
- R3.1 `publish` SHALL write `board/minutes/NNNN.json` containing the mandate rules, the
  SHA-256 of the mandate block, a reason, and the hash of the previous minute.
- R3.2 WHEN the mandate block in this file no longer matches the latest minute, THE gate
  SHALL deny every gated call with `MANDATE_DRIFT`.

### R4. Append-only, hash-chained ledger
- R4.1 EVERY gate decision SHALL append a row to `board/ledger.jsonl` containing the
  full decision inputs, the decision, the reason, and the hash of the previous row.
- R4.2 AFTER a cleared edit, THE post-tool hook SHALL record the post-image SHA-256 as
  a `CONSEQUENCE` row.
- R4.3 WHEN a controlled or frozen file changes with no matching consequence, THE
  drift check SHALL record one `VIOLATION` row per distinct change (not one per call).

### R5. Replay
- R5.1 `python3 board/cli.py replay` SHALL verify the hash chain and re-derive every
  recorded decision from its recorded inputs using the same pure function the gate uses.
- R5.2 WHEN any re-derived decision differs from the recorded one, replay SHALL exit
  non-zero and print both.

### R6. Fail closed
- R6.1 WHEN the gate crashes, cannot parse its input, or cannot read the mandate, THE
  hook wrapper SHALL exit 2 (deny). Any non-zero, non-2 exit from the gate SHALL be
  converted to 2.

### R7. Honest limits
- R7.1 THE README and the submission text SHALL state that the gate covers the agent's
  file-edit tools and recognised shell commands only, can be removed by someone with
  repository access, and that shell commands which build paths at runtime can bypass it.
  Bypasses are detected after the fact by the drift check and replay.

### R8. The revival (change request #1)
- R8.1 THE revived program SHALL run on Python 3.12 and later with no `asyncore`.
- R8.2 THE original test suite, ported with the minimum necessary changes, SHALL pass
  against the revived program.
- R8.3 EVERY edit to `revived/**` SHALL appear in the ledger as a cleared proposal
  followed by a consequence row.
