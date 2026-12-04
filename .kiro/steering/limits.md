---
inclusion: always
---

# What the gate cannot do

State these plainly in the README, the Devpost text and the video. Do not claim more.

1. It covers the agent's file-edit tools and recognised shell commands, including paths
   that reach a governed file through an existing symlink. Three things get past it, all
   caught afterwards by the drift check (`evidence/bypass-suite.md`, attempts 6, 12, 15):
   a path built at runtime (`'re'+'vived'`), a symlink created and used in the same
   command, and an ordinary file swapped for a symlink between the check and the write.
2. It is advisory and removable. Anyone with repository access can delete the hooks.
   With the protection removed, every attempt in the bypass suite lands; the operator's
   `verify` or `replay` still catches every one afterwards. Prevention needs the hooks;
   detection does not.
3. A hook that crashes with exit code 1 lets the tool run. The wrapper converts every
   non-zero exit to 2. A missing wrapper would fail open.
4. Kiro does not enforce hook timeouts in this environment (observed). The gate must be
   fast.
5. Hooks do not fire for manual saves. Manual edits are caught only by drift detection.
6. The operator and the agent share one shell in Kiro Web. The role separation is
   procedural and visible in the ledger, not cryptographic.
