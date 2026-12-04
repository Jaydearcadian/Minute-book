// Build-time parity check. Fails the build unless, on the real ledger:
//   1. the browser's canonical JSON + SHA-256 reproduces every row hash and chain link, and
//   2. the JS port of decide() re-derives every recorded decision (same rows replay.py checks).
import { readFileSync } from "fs";
import { parse, verifyChain, num, canonical, sha256js } from "../src/lib/canon.js";
import { decide } from "../src/lib/decide.js";

export async function parity(ledgerPath, minutes) {
  const rows = readFileSync(ledgerPath, "utf8").split("\n").filter((l) => l.trim()).map(parse);
  const chain = await verifyChain(rows);
  // the pure-JS SHA-256 (used where Web Crypto is missing) must agree on every row too
  for (const r of rows) { const b = { ...r }; delete b.sha256; if (sha256js(new TextEncoder().encode(canonical(b))) !== r.sha256) { chain.ok = false; chain.first = chain.first || num(r.seq); } }
  let checked = 0, skipped = 0;
  const bad = [];
  for (const r of rows) {
    if (r.type !== "DECISION") continue;
    if (r.reason.endsWith("_RACE")) { skipped++; continue; }
    const inp = r.inputs, m = minutes[String(num(inp.minute))];
    const clr = (inp.clearances || []).map((c) => ({ ...c, minute: num(c.minute) }));
    const got = decide(m ? m.rules : null, num(inp.minute), inp.mandate_ok, inp.proposal, clr);
    checked++;
    if (got[0] !== r.decision || got[1] !== r.reason || got[2] !== r.clearance) bad.push(`row ${num(r.seq)}: recorded ${r.decision} ${r.reason}, JS derives ${got.join(" ")}`);
  }
  return { rows: rows.length, chain, checked, skipped, bad };
}
