---
inclusion: always
---

# What the gate cannot do

State these plainly in the README, the Devpost text and the video. Do not claim more.

1. It covers the agent's file-edit tools and recognised shell commands. A shell command
   that builds a path at runtime can bypass it. We observed this in the spike
   (`'pro'+'tected'`). The drift check and replay catch such edits afterwards.
2. It is advisory and removable. Anyone with repository access can delete the hooks.
   With the hook removed, the protected edit lands (observed in the control arm).
3. A hook that crashes with exit code 1 lets the tool run. The wrapper converts every
   non-zero exit to 2. A missing wrapper would fail open.
4. Kiro does not enforce hook timeouts in this environment (observed). The gate must be
   fast.
5. Hooks do not fire for manual saves. Manual edits are caught only by drift detection.
6. The operator and the agent share one shell in Kiro Web. The role separation is
   procedural and visible in the ledger, not cryptographic.
