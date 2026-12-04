# Minute Book design system

The rules behind the site in `site/src`. Tokens live in `site/src/ds/tokens.css`, shared
components in `site/src/ds/ui.jsx` and `ds/components.css`, and every one of them is rendered
live on the specimens page (`?ds`). When this file and the code disagree, fix one of them in
the same change.

## 1. The idea

A haunted office. The night shift of a 1971 change-control board, staffed by sheet ghosts,
with a desk, a lamp, a monitor and a mug for every decision. Everything a judge reads or
clicks is plain HTML; the 3D desk, the goo and the ghosts are the stage around it.

Three references set the look (kept off the public branch; all art on the site is drawn in code):

| Reference | What we took |
|---|---|
| The tall sheet ghost | The palette (grey-blue sheet, void face, two white eyes), the nav and footer as a piece of the sheet, heavy drips |
| The ghost mail carrier | The revival moment: Pumpkin Post mood, the postman, the letter |
| The cat at the desk | The night-shift desk in the hero; mugs with joker faces |

**Voice.** Mechanism before myth. The clerk speaks broken bureaucratese on top ("Why this
happen / becuz no clearance."); the exact machine output sits underneath in mono
(`decide() returns ("DENY", "NO_CLEARANCE", None)`). Never one without the other. Limits are
stated plainly, in the page's own section (Limits).

**Plain words first.** Write for a reader who has never used an AI coding tool, then give
the engineer the exact name. Rules for copy:

- Say what happens, with the doer as the subject: "the gate refuses the edit", not "the
  edit is denied".
- Use one term per idea across the page, the README and the glossary: assistant, hook,
  protected file, clearance, hash, ledger (the logbook), replay. Define a term the first
  time a section uses it, and keep the glossary card in the board section complete.
- Put the code name in `code` after the plain sentence, never instead of it:
  "If someone edits the rules without publishing them, the gate refuses every protected
  edit (`MANDATE_DRIFT`)."
- Headings name the thing ("The logbook"), not a pun the reader has to decode.
- No slogans, no invented numbers, and no sentence that would fit another project's page.
  The writing guide we follow is `forjd/better-writing`.

## 2. Colour

Two moods share one set of semantic names, switched by `<html data-mood>` and blended over
1.2 s by registered `@property` colours. The 3D scene and the goo shaders read the same mood
through the event bus, so canvas and HTML never disagree for more than a frame.

| Token | Night Board | Pumpkin Post | Use |
|---|---|---|---|
| `--bg` | `#0A0F16` | `#F2A33F` | page |
| `--surface` | `#141C27` | `#FFF5E4` | cards |
| `--line` | `#243040` | `#E0A060` | borders, rails |
| `--text` | `#E6EDF2` | `#2A1C16` | body text |
| `--muted` | `#A9B3C1` | `#6A4632` | secondary text |
| `--accent` | `#E9B66B` | `#FFF5E4` | second line of headlines, links |
| `--rim` | spirit, ice, ecto | pumpkin, coral, rose | the goo's gradient rim |

The sheet (`--sheet-200 #C6D3DC`, ink `--ink-900 #161D28`) is the nav and the hem. Paper
(`--paper #EEF2F5`, ink `--paper-ink #1B2230`) is every form, slip, drawer and minute.

**Signals have one meaning each and keep it in both moods:**

| Signal | Value | Means |
|---|---|---|
| `--ecto` | `#B8FF3C` | allow, verified, OK |
| `--rose` | `#FF2D75` | deny |
| `--spirit` | `#A35CFF` | violation: changed outside the board |
| `--pumpkin` | `#F4A23A` | operator; the primary action |
| `--hex` | `#FF4FD8` | tamper, broken chain. Turns the whole rim pink |
| `--ice` | `#5BD7FF` | frozen |

Ecto on cream fails contrast, so in Pumpkin Post every ecto text colour becomes `#2F6B1F`.
Signal colours under 4.5:1 are used as fills, rims and dots, never for body text.

## 3. Type

| Role | Font | Settings |
|---|---|---|
| Display (`--fs-hero`, `--fs-d1`, `--fs-d2`) | Bricolage Grotesque 800 | `opsz 96, wdth 75`, line height 0.84 to 0.95 |
| Headings in cards (`--fs-h3`) | Bricolage 800 | `wdth 78 to 80` |
| Body (`--fs-body`, `--fs-lede`) | Bricolage | `opsz 14, wdth 100` |
| Code, hashes, reason codes, kickers | JetBrains Mono | kickers: 12 px, `.18em` tracking, uppercase |
| The clerk (retro dialogs only) | Pixelify Sans | ligatures off, or "fi" breaks |

The fonts are latin subsets (`U+0000-00FF`, general punctuation, `−`). There is no `→`, `✓`,
`☐` or `◇`: write "returns", draw ticks and boxes in SVG or CSS.

**Variable axes are the micro-interaction.** Links and buttons swell on hover (`wght` up) and
squash on press (`wdth` down to 75), on the `--spring` curve. Nothing changes width in layout:
the swell is optical only.

## 4. Space, shape, depth

- Space is a 4 px scale, `--s1` (4) to `--s11` (120). Sections use `--s11` top and bottom.
- Content width `--wrap` 1320 px with a 40 px gutter (18 px under 760 px).
- Radii: paper 6, tooltip 10, stamp 12, card 16, sheet 28, pill 999. Retro chrome has none.
- Shadows: `--sh-paper` (soft, for paper on a desk), `--sh-hard` (cartoon offset, for things
  that speak: dialogs, toasts, the form, the drawer), `--glow` (signals only).
- Layers are tokens (`--z-*`): stage 0, copy 5, drawer 70, nav goo 61, nav 62, cast 64, dialog 80.

## 5. Motion

Every moving thing is a damped spring (`lib/spring.js`, fixed 240 Hz substeps) or a CSS curve
sampled from one (`--spring`, `--snap`).

| Spring | k · c | Used for |
|---|---|---|
| Slam | 900 · 34 | stamps landing (scale from 2.6x), with one jolt of the surface |
| Snap | 420 · 30 | UI state: segmented pill, chips, drawer |
| Drift | 120 · 11 | ghosts following, the hover blob, the rider |
| Eyes first | 600 · 40 | eyes move before bodies |
| Dock | 150 · 21 | the nav bar docking into the pill |
| Mood | 60 · 15.5 | Night to Pumpkin Post |

Rules:

1. **Goo obeys speed.** Drips stretch with scroll velocity and let go of drops; over the
   headline they stay short so the copy reads.
2. **Paper enters with a tilt** (`useReveal`: rise 34 px, rotate ±1.2°, elastic settle).
3. **Stamps slam once.** One shake per stamp, never a loop.
4. **Sweeps run on a clock, not on frames.** The verify sweep hashes first, then plays over
   1.6 s, so a slow machine shortens frames instead of stretching the animation.
5. **Off screen, stop.** The 3D desk stops rendering when the hero leaves the viewport; the
   hem only draws while visible.
6. **Reduced motion** (`prefers-reduced-motion`) jumps every animation to its end state. The
   content and controls are identical.
7. **The mood changes in one place**: the case section's "Run the revival". "Lights out"
   undoes it.

## 6. Components

| Component | File | Notes |
|---|---|---|
| `SectionHead` | `ds/ui.jsx` | numbered kicker pill, display h2, lede. One per section |
| `Stamp` + `slam()` | `ds/ui.jsx` | DENIED, CLEARED, FROZEN, RECEIVED, VOID. Worn ink via the `#stampInk` SVG filter |
| `RetroDialog` | `ds/ui.jsx` | 90s chrome (no OS branding), clerk line on top, exact code below. Focus moves in, Tab is trapped, Esc closes, focus returns |
| `Hash` | `ds/ui.jsx` | 8 characters shown, 64 in the title, click copies, never reflows |
| `Check` | `ds/ui.jsx` | paper form box; the tick draws itself in rose |
| `Segmented` | `ds/ui.jsx` | radiogroup; the pill slides with Motion `layoutId` |
| `Terminal` | `ds/ui.jsx` | real captured output only, never typed by hand |
| `Slip` | `ds/ui.jsx` | taped paper note; sways on its tape on hover |
| `Mug` | `ds/ui.jsx`, `lib/faces.js` | one face per row type: grin allow, sad clown deny, crack violation, monocle operator, asleep quiet. Same design as the 3D decals |
| `.btn`, `.btn.primary` | `styles.css` | pumpkin primary, glass secondary; variable-axis hover and press |
| `.tag` | `ds/components.css` | row-type labels, coloured by signal |
| Goo surface | `nav/goo.js` | one SDF field (bar, drips, drops, blob) in WebGL2, soft 2.5D shading, rim, glow, shadow. Used by the nav and the hem |
| Cast | `nav/ghosts.jsx` | rider, peekers, sitter with stitched legs, the mark |

## 7. Data honesty

Numbers on the page are baked from the repository by `site/tools/snapshot.py`. The build
(`site/build.mjs`) fails unless the browser code agrees with the Python board on every row of
the real ledger: canonical JSON and SHA-256 (Web Crypto and the pure-JS fallback) and the
`decide()` port. Shell commands are never shown, only tool, reason and target.

## 8. Accessibility

- Everything that matters is HTML; canvases are `aria-hidden`.
- Visible focus ring in ecto everywhere; a skip link.
- The mug wall has a full HTML table of the same rows; the drawer steps with j and k.
- Dialogs: `role="alertdialog"`, focus management as above.

## 9. Changing this system

Add a token before using a new value twice. Add a specimen to `?ds` for any new shared
component. Keep this file and `.kiro/steering/design-system.md` in step.
