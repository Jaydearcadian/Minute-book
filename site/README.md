# site/

The website at https://minute-book-board.vercel.app (mirror: https://jaydearcadian.github.io/Minute-book/). It explains the board, lets
visitors try the gate, and re-checks the real logbook in the browser.

| Path | What it is |
|---|---|
| `src/` | The page: React, three.js (the 3D desk), GSAP and Lenis (scrolling), Motion, anime.js, lottie-web, and a WebGL shader for the dripping nav and footer |
| `src/ds/` | Colours, type sizes and the shared components the sections use |
| `src/lib/decide.js` | `board/decide.py` rewritten in JavaScript, for the "Try it" section |
| `src/lib/canon.js` | Hashes logbook entries exactly the way `board/ledger.py` does |
| `src/lib/replay.js` | Runs `decide.js` again on every stored decision, like `board/replay.py`. Used by the build and by "Check it yourself" |
| `tools/snapshot.py` | Reads the board and writes `src/data/`: counts, logbook entries, test output from the revival, bypass results |
| `tools/parity.mjs` | Run by the build. Fails it unless the JavaScript gives the same hash and the same decision as the Python for every logbook entry |
| `build.mjs` | Builds `dist/`. With `--publish` it also copies the build to `www/`, which GitHub Pages serves |
| `design/` | The mood board, wireframes and architecture notes made before the build |
| `www/` | The published build, served by Vercel (`vercel.json` at the repository root) and GitHub Pages. Generated, do not edit by hand |

Build and publish:

```bash
cd site
npm install
python3 tools/snapshot.py
node build.mjs --publish
```
