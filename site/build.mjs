// Build the site into site/dist: one ES module bundle, its CSS, fonts, the page and the ledger.
//   python3 tools/snapshot.py && node build.mjs
// The build fails unless the page's JS (canonical hashing and the decide() port) agrees with the
// Python board on every row of the real ledger.
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "fs";
import { parity } from "./tools/parity.mjs";

const out = "dist";
const snap = JSON.parse(readFileSync("src/data/snapshot.json", "utf8"));
const p = await parity("src/data/ledger.jsonl", snap.minutes);
console.log(`parity   chain ${p.chain.ok ? "intact" : "BROKEN at " + p.chain.first} over ${p.rows} rows; decide() ${p.checked - p.bad.length}/${p.checked} match (${p.skipped} race rows skipped)`);
if (!p.chain.ok || p.bad.length) { p.bad.slice(0, 12).forEach((b) => console.error("  " + b)); process.exit(1); }

// the page quotes these numbers, so they come from this run
writeFileSync("src/data/parity.json", JSON.stringify({ rows: p.rows, checked: p.checked, matching: p.checked - p.bad.length, skipped: p.skipped }));
rmSync(out, { recursive: true, force: true });
mkdirSync(out + "/data", { recursive: true });
await build({
  entryPoints: ["src/main.jsx"], bundle: true, splitting: true, format: "esm", outdir: out, entryNames: "app",
  chunkNames: "chunks/[name]-[hash]", minify: true, target: ["es2022"], jsx: "automatic", legalComments: "linked",
  define: { "process.env.NODE_ENV": '"production"' }, logLevel: "warning",
});
cpSync("src/index.html", `${out}/index.html`);
cpSync("assets/fonts", `${out}/fonts`, { recursive: true });
cpSync("../.nojekyll", `${out}/.nojekyll`);
// the ledger exactly as snapshot.py read it, so the mug wall can re-hash it in the browser
cpSync("src/data/ledger.jsonl", `${out}/data/ledger.jsonl`);
writeFileSync(`${out}/data/parity.json`, JSON.stringify({ rows: p.rows, checked: p.checked, matching: p.checked - p.bad.length, skipped: p.skipped, generated: snap.generated }));
// GitHub Pages serves main:/ (no Actions on this account), so the published copy is committed
// at site/www and the root index.html forwards to it. `node build.mjs --publish` refreshes it.
if (process.argv.includes("--publish")) {
  rmSync("www", { recursive: true, force: true });
  cpSync(out, "www", { recursive: true });
  console.log("published to site/www");
}
for (const f of ["app.js", "app.css", "data/ledger.jsonl"]) console.log(f.padEnd(8), (statSync(`${out}/${f}`).size / 1024).toFixed(0) + " KB");
