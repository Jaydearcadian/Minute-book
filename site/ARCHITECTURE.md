# Minute Book site: UI graph and architecture

Design sources: `site/design/moodboard.html` (look, cast, motion) and
`site/design/wireframes.html` (layout, interactions 1–17). This file is how the pieces fit.

## 1. Principles

1. **Content is HTML.** Everything a judge reads, clicks, copies or tabs to is real HTML:
   headings, links, buttons, the gate console, dialogs, the row drawer, the fine print.
2. **Motion is the stage.** Everything that moves around the content (goo, drips, ghosts,
   mugs, stamps, light, the mood blend) is drawn by one Ebitengine program running as
   WebAssembly, so it all shares one renderer, one clock and one set of springs.
3. **Nothing is faked.** Counts, hashes, test results and ledger rows are baked from the
   repository at build time. The decision function on the page is a port of
   `board/decide.py` and is checked against every row of the real ledger.
4. **It still works without the stage.** Reduced motion, no WebGL, or a slow phone get a
   finished-looking page with still posters and the same content and controls.

## 2. Layers

```mermaid
flowchart TB
  subgraph Build["Build time · python3 site/build.py"]
    L[(board/ledger.jsonl)] --> SNAP
    M[(board/minutes/*.json)] --> SNAP
    C[(board/consumed, clearances)] --> SNAP
    T[["run vendor/ and revived/ on 3.12 + 3.13"]] --> SNAP
    SNAP[snapshot.json] --> HTML[index.html from template]
    GO[[go build GOOS=js GOARCH=wasm site/stage]] --> WASM[stage.wasm]
    PAR[["parity checks: Go decide vs Python, JS canonical JSON vs Python"]]
  end
  subgraph Browser["Browser"]
    subgraph Page["Page document (HTML + CSS + page.js)"]
      DOM[Sections, nav, dialogs, console, drawer]
      PJ[page.js: layout tracker, input relay, chain verifier, a11y]
    end
    subgraph Stage["Stage iframe (transparent, pointer-events: none, aria-hidden)"]
      EB[Ebitengine game loop]
      SH[Kage shaders: goo, light, grain, mood blend]
      DG[decide.go]
    end
    PJ <-- postMessage --> EB
  end
  HTML --> DOM
  WASM --> EB
  SNAP --> PJ
  SNAP --> EB
```

**Why an iframe.** Ebitengine allows one game per process, appends its own canvas to
`<body>`, and stretches it to 100% of the window (checked in v2.10.6 source:
`internal/ui/ui_js.go`, `run.go`). A same-origin iframe gives it a document of its own
that it can take over, layered over the page at `position: fixed; inset: 0` with
`pointer-events: none`. It runs with `ScreenTransparent: true`, so the page shows through.

## 3. UI graph

Each section lists its HTML parts (what you can read and use) and its stage actors (what
moves). Numbers match the wireframe notes.

```mermaid
flowchart LR
  Shell[Page shell] --> Nav & Hero & Board & Gate & Wall & Case & Errata & Exhibits & Foot

  Nav[0 · Nav] --> NavD["HTML: mark, links, Repo, menu (mobile), lights-out toggle"]
  Nav --> NavS["stage: GooPill (metaball + rim), CornerDrip ×2, Peeker ×2, FallingDrop"]

  Hero[1 · Hero] --> HeroD["HTML: kicker, h1, lede, Try-to-edit, Read-the-minutes, live counts"]
  Hero --> HeroS["stage: Desk, Monitor + LightCone, Lamp, Clerk, MugRow (newest rows), Swarm, ScrollDrip"]

  Board[2 · The board] --> BoardD["HTML: 4 step cards, tagline"]
  Board --> BoardS["stage: TypedSpec, FoldingMinute + WaxSeal, Postman + Letter, MugDrop"]

  Gate[3 · Poke the gate] --> GateD["HTML: tool, path, situation toggles, Submit, RetroDialog, decide() output"]
  Gate --> GateS["stage: ProposalSlip, Stamp (slam), SignalGlow"]

  Wall[4 · Mug wall] --> WallD["HTML: Verify, Tamper, filters, RowDrawer, accessible row table"]
  Wall --> WallS["stage: Shelves, Mug ×N (one per ledger row), Magnifier, CrackRun"]

  Case[5 · The case] --> CaseD["HTML: before / after terminals, came back, stayed dead, Run the revival"]
  Case --> CaseS["stage: TestDots 0 to 23, MoodBlend Night to Post, Postman landing, ConfettiGhosts"]

  Errata[6 · Errata] --> ErrD["HTML: 4 limit cards, bypass transcript"]
  Errata --> ErrS["stage: TapedSlips (sway), LunchBreak clerk"]

  Exhibits[7 · Exhibits] --> ExD["HTML: spec, steering, hooks, surprises, links to GitHub"]

  Foot[8 · Footer] --> FootD["HTML: laundry label (licence, disclosure, ledger head), links"]
  Foot --> FootS["stage: Hem (goo drips, breathing), Sneakers (tap, kick)"]
```

### Shared components

| Component | Layer | Used in | Notes |
|---|---|---|---|
| `RetroDialog` | HTML | hero, gate, wall, errata | Original 90s-style chrome (no OS branding), Pixelify Sans, focus trap, Esc closes. Line in the clerk's voice on top, exact reason code underneath. |
| `Stamp` | stage | hero, gate, board | DENIED · CLEARED · FROZEN · RECEIVED · VOID. Slam spring, 1-frame shake, ink spread. |
| `Mug` | stage | hero, wall, case | Face by row type: grin ALLOW, sad clown DENY, crack VIOLATION, monocle OPERATOR, asleep quiet. |
| `Hash` | HTML | everywhere | 8 chars shown; hover shows 64; click copies; never reflows layout. |
| `GooSurface` | stage | nav, footer, menu sheet | Metaball field in a Kage shader; blobs come from DOM rects plus actor blobs. |
| `Swarm` | stage | global | Ghosts with lagged scroll follow, scatter from clicks, duck from the cursor. |

## 4. States

### Mood (global)

```mermaid
stateDiagram-v2
  [*] --> Night
  Night --> Post: revival passes (Case · Run the revival, or scroll past its end)
  Post --> Night: lights-out toggle in the nav
  Night --> Tamper: Tamper on the mug wall
  Post --> Tamper: Tamper on the mug wall
  Tamper --> Night: undo (if it came from Night)
  Tamper --> Post: undo (if it came from Post)
```

The mood is one uniform in the stage's final shader pass (palette blend, critically
damped, k 60 · c 15.5) and one `data-mood` attribute on `<html>` that swaps the CSS
custom properties. They switch on the same event, so the HTML and the canvas never
disagree for more than a frame.

### Hero loop (interaction 2)

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Proposing: Try to edit something
  Proposing --> Denied: slip reaches the desk
  Denied --> Dialog: stamp settles
  Dialog --> Delivering: user presses "ask board"
  Delivering --> Cleared: postman hands over the letter
  Cleared --> Idle: mug drops onto the row
  Dialog --> Idle: user presses "fine"
```

### Chain verification (interactions 10, 11)

```mermaid
stateDiagram-v2
  [*] --> Ready
  Ready --> Verifying: Verify
  Verifying --> Intact: every row hash and link recomputed
  Verifying --> Broken: first mismatch at row k
  Ready --> Tampered: Tamper (in memory only)
  Tampered --> Verifying: Verify
  Broken --> Ready: undo
```

## 5. Page and stage protocol

`window.postMessage` between the page and the same-origin iframe, JSON, versioned `v: 1`.

| Direction | Message | Payload | When |
|---|---|---|---|
| page to stage | `init` | snapshot, mood, reducedMotion, dpr, viewport | once, after the stage says `ready` |
| page to stage | `layout` | `{id: [x, y, w, h]}` for every anchor element | on load, resize, font load, and after layout changes (ResizeObserver) |
| page to stage | `scroll` | y, velocity (px/s) | every animation frame while scrolling |
| page to stage | `pointer` | x, y, buttons | pointer move, down, up |
| page to stage | `cue` | name, args (e.g. `stamp DENIED`, `verify.progress 0.42`, `tamper 147`, `revive`) | a user action needs choreography |
| page to stage | `decide` | request id, proposal | gate console Submit |
| stage to page | `ready` | capabilities, wasm build hash | stage booted |
| stage to page | `hover` | actor kind and id (e.g. mug 138) or none | pointer enters or leaves a stage actor |
| stage to page | `activate` | actor kind and id | click on a stage actor, so the page can open the drawer |
| stage to page | `decided` | request id, (decision, reason, clearance) | answer to `decide` |
| stage to page | `parity` | rows checked, rows matching | independent Go replay of the real ledger at boot |
| stage to page | `cue.done` | name | so the page can open a dialog after the stamp lands |

Because the iframe ignores the pointer, the page forwards input and the stage does its
own hit-testing for actors (mugs, sneakers, peekers). Any stage actor you can click has an
HTML equivalent: mugs are mirrored by the accessible row table and the drawer.

## 6. Stage (Go + Ebitengine)

```
site/stage/
  main.go              boot, RunGameWithOptions(ScreenTransparent), fixed 120 Hz update, vsync draw
  bridge/              syscall/js: message in/out, JSON decode, layout and pointer state
  motion/              springs (k, c, m), timelines, "eyes first" lead, velocity tracking
  scene/               scene graph, layers (back, mid, front, overlay), per-section culling
  actors/              clerk, postman, swarm, mug, stamp, goo, hem, sneakers, slip, magnifier
  draw/                vector paths for the cast (ported from the mood board SVG)
  shaders/             goo.kage, light.kage, grain.kage, mood.kage
  gate/                decide.go (port of board/decide.py) + parity test over the real ledger
```

- **Rendering:** vector paths filled with anti-aliasing into offscreen images, composited
  by Kage shaders. Goo is a metaball field from blob lists. Light is a cone plus radial
  falloff. Grain is a cheap hash noise. Mood blends two palettes.
- **Quality:** the canvas renders at device pixel ratio capped at 2, so lines stay crisp on
  retina screens. Sections outside the viewport stop updating.
- **Motion:** every movement is a spring from the mood board's table (Slam, Snap, Drift,
  Eyes first, Goo obeys speed, Earned warm-up), integrated at a fixed 120 Hz step so it
  behaves the same at any frame rate.
- **Size:** a minimal Ebitengine 2.10.6 wasm measured 12.2 MB raw, 2.9 MB gzipped. The
  page shows still posters until the stage is ready, so nothing waits on it.

## 7. Page (HTML, CSS, page.js)

- One `index.html` rendered by `site/build.py` from a template plus `snapshot.json`.
- CSS custom properties for both moods, switched by `<html data-mood>`. Variable-font axes
  (Bricolage `wght`, `wdth`, `opsz`) drive hover and press micro-interactions in CSS, with
  springs approximated by `linear()` easing curves sampled from the same spring maths.
- `page.js` (plain ES modules, no framework):
  - **layout tracker:** ResizeObserver plus scroll position, sends anchor rects to the stage.
  - **input relay:** pointer and scroll with velocity.
  - **chain verifier:** Web Crypto SHA-256 over canonical JSON identical to Python's
    `json.dumps(sort_keys=True, separators=(",", ":"), ensure_ascii=True)`.
  - **gate console:** composes proposals, shows dialogs.
  - **easter eggs:** `sudo`, and the Konami code takes the clerk's visor off.
- **Fonts:** bundled latin subsets. The subset has no right or left arrows, tick marks or
  checkbox characters, so the UI uses drawn icons for those.

## 8. Build and publish

```
python3 site/build.py
  1. snapshot   read board/ (ledger, minutes, clearances), compute counts, ledger head
  2. evidence   run vendor/ and revived/ on .venv312 and .venv313, capture real output
  3. parity     go test ./site/stage/gate   (Go decide == recorded decision on every row)
                node or browser check: JS canonical JSON hash == Python row hash on every row
  4. stage      GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" -o build/stage.wasm
  5. page       render template to build/index.html, copy assets, wasm_exec.js, posters
python3 board/cli.py report
  copies build/ into docs/ as the operator, then records an ACCEPT row in the ledger
  listing every docs/ file hash, so publishing the site is itself in the minutes
```

GitHub Pages serves `main:/docs` with `.nojekyll`, so no Actions are needed. Once
submitted, the repository and the site are frozen (organisers' checklist: no edits after
the deadline).

## 9. Fallbacks and accessibility

| Condition | Behaviour |
|---|---|
| `prefers-reduced-motion: reduce` | Stage draws one still frame per section and never animates. Stamps and dialogs appear without motion. |
| Stage not ready yet or failed | SVG posters (exported from the mood board) sit where the stage would draw. Everything works. |
| Narrow screen | Single column, scene above the text in the hero, board steps become swipe cards, nav becomes mark + menu. |
| Keyboard | Every control is reachable; dialogs trap focus; `j` / `k` step the mug wall; visible focus ring in ecto. |
| Screen reader | Stage iframe is `aria-hidden`. Mugs are mirrored by a real table of ledger rows. |

## 10. Verification

- Playwright screenshots of every section in both moods at 1440 and 390 wide.
- Frame-time log from the stage (`fps` debug message) on a throttled CPU profile.
- Parity: Go `decide` against every recorded decision; JS canonical hash against every row.
- Contrast: body text pairs at 4.5:1 or better (signal colours under 4.5:1 are fills only).
- `python3 demo/audit.py` stays green.

## 11. Open risks

- **Pages compression:** unknown whether GitHub Pages gzips `application/wasm`. Check
  once Pages is enabled. If it doesn't, the stage loads 12+ MB uncompressed.
- **Iframe transparency** with `ScreenTransparent` needs checking in Chromium, Firefox and
  Safari.
- **JS canonical JSON vs Python:** both print floats as shortest round-trip, but the parity
  check must run on every row before we rely on it.
