---
inclusion: fileMatch
fileMatchPattern: "site/**"
---

# Minute Book site: design system steering

When you change anything under `site/`, follow the design system:

#[[file:site/DESIGN.md]]

Working rules:
- Use tokens from `site/src/ds/tokens.css`. Add a token before using a new value twice.
- Reuse the shared components in `site/src/ds/ui.jsx`. A new shared component gets a specimen
  on the `?ds` page in the same change.
- Signals keep one meaning each: ecto allow, rose deny, spirit violation, pumpkin operator,
  hex tamper, ice frozen.
- The clerk's line goes on top, the exact machine output underneath. Never invent numbers:
  they come from `site/tools/snapshot.py`, and the build must pass its parity check.
- The fonts are latin subsets. Do not use arrows, ticks or box glyphs; draw them.
- Every animation must reach its end state under `prefers-reduced-motion`.
- This file is a controlled path. Editing it needs a clearance, like any other steering file.
