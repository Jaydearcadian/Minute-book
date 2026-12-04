# site/

The website at https://jaydearcadian.github.io/Minute-book/. It explains the board, lets
visitors try the gate, and re-checks the real logbook in the browser.

| Path | What it is |
|---|---|
| `src/` | The page: React, three.js (the 3D desk), GSAP and Lenis (scrolling), Motion, anime.js, lottie-web, and a WebGL shader for the dripping nav and footer |
| `src/ds/` | The design system's tokens and shared components. The rules are in [`DESIGN.md`](DESIGN.md), and `?ds` on the live site shows every component |
| `src/lib/decide.js` | `board/decide.py` rewritten in JavaScript, for the "Try it" section |
| `src/lib/canon.js` | Hashes logbook entries exactly the way `board/ledger.py` does |
| `tools/snapshot.py` | Reads the board and writes `src/data/`: counts, logbook entries, test output from the revival, bypass results |
| `tools/parity.mjs` | Run by the build. Fails it unless the JavaScript gives the same hash and the same decision as the Python for every logbook entry |
| `build.mjs` | Builds `dist/`. With `--publish` it also copies the build to `www/`, which GitHub Pages serves |
| `design/` | The mood board, wireframes and architecture notes made before the build |
| `www/` | The published build. Generated, do not edit by hand |

Build and publish:

```bash
cd site
npm install
python3 tools/snapshot.py
node build.mjs --publish
```
