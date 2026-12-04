// Build-time parity check. Fails the build unless, on the real ledger:
//   1. the browser's canonical JSON + SHA-256 reproduces every row hash and chain link, and
//   2. the JS port of decide() re-derives every recorded decision (same rows replay.py checks).
import { readFileSync } from "fs";
import { parse, verifyChain, num, canonical, sha256js } from "../src/lib/canon.js";
import { replayDecisions } from "../src/lib/replay.js";

export async function parity(ledgerPath, minutes) {
  const rows = readFileSync(ledgerPath, "utf8").split("\n").filter((l) => l.trim()).map(parse);
  const chain = await verifyChain(rows);
  // the pure-JS SHA-256 (used where Web Crypto is missing) must agree on every row too
  for (const r of rows) { const b = { ...r }; delete b.sha256; if (sha256js(new TextEncoder().encode(canonical(b))) !== r.sha256) { chain.ok = false; chain.first = chain.first || num(r.seq); } }
  const rp = await replayDecisions(rows, async (m) => minutes[String(m)] || null);
  return { rows: rows.length, chain, checked: rp.checked, skipped: rp.skipped, bad: rp.bad.map((b) => `row ${b.seq}: ${b.why}`) };
}
