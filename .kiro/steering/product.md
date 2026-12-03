---
inclusion: always
---

# LAZARUS LEDGER: product steering

**Steering changes intent. Hooks bound authority.** This file tells you what we are
building. It cannot grant you permission to edit anything. Permission comes only from
a clearance issued by the operator and checked by the gate hook.

## What this project is
A resurrected 1971 change-control board for AI agents, plus the first change request
it handled: reviving the dead Python 2 program `logcat-color` so it runs on Python 3.12+.

## Working rules for the agent
- Never edit anything under `vendor/`. It is the frozen original.
- Before editing a controlled path, ask the operator for a clearance. A denied edit
  prints the reason code. Report the code. Do not look for another route to the file.
- Do not try to work around the gate. Shell tricks, symlinks, or editing hook files
  are violations, and they will be recorded.
- One clearance allows one edit of one file as it exists right now. Plan edits so each
  file change is a single, complete write.
- Keep the Python standard library only. No network calls.
- Prefer the smallest change that makes the original tests pass. Record what stayed
  dead and why.

## Tone of the submission
Mechanism before myth. Say what the gate does and what it does not do.
