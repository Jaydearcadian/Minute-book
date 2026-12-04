// Build the site into site/dist: one ES module bundle, its CSS, fonts and the page.
//   node build.mjs           (run python3 tools/snapshot.py first to refresh the ledger data)
import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync, statSync } from "fs";

const out = "dist";
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
await build({
  entryPoints: ["src/main.jsx"], bundle: true, splitting: true, format: "esm", outdir: out, entryNames: "app",
  chunkNames: "chunks/[name]-[hash]", minify: true, target: ["es2022"], jsx: "automatic", legalComments: "linked",
  define: { "process.env.NODE_ENV": '"production"' }, logLevel: "warning",
});
cpSync("src/index.html", `${out}/index.html`);
cpSync("assets/fonts", `${out}/fonts`, { recursive: true });
cpSync("../.nojekyll", `${out}/.nojekyll`);
for (const f of ["app.js", "app.css"]) console.log(f.padEnd(8), (statSync(`${out}/${f}`).size / 1024).toFixed(0) + " KB");
