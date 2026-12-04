// Re-derive every recorded decision the way board/replay.py does, using the JS port of decide().
// Shared by the build's parity check and the page's "Check it yourself" panel.
import { decide } from "./decide.js";
import { num } from "./canon.js";

// rows: parsed ledger entries. rulesFor(minute) returns { rules, sha } for a published minute, or null.
export async function replayDecisions(rows, rulesFor) {
  let checked = 0, skipped = 0;
  const bad = [];
  for (const r of rows) {
    if (r.type !== "DECISION") continue;
    if (String(r.reason).endsWith("_RACE")) { skipped++; continue; }
    const inp = r.inputs, minute = num(inp.minute);
    const m = minute == null ? null : await rulesFor(minute);
    if (m && inp.rules_sha && m.sha !== inp.rules_sha) bad.push({ seq: num(r.seq), why: `rules hash differs from minute ${minute}` });
    const clr = (inp.clearances || []).map((c) => ({ ...c, minute: num(c.minute) }));
    const got = decide(m ? m.rules : null, minute, inp.mandate_ok, inp.proposal, clr);
    checked++;
    if (got[0] !== r.decision || got[1] !== r.reason || got[2] !== r.clearance) {
      bad.push({ seq: num(r.seq), why: `recorded ${r.decision} ${r.reason}, replay gives ${got[0]} ${got[1]}` });
    }
  }
  return { checked, skipped, bad };
}
