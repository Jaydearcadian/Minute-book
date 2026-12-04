import { useRef, useState } from "react";
import { Segmented, Hash, pad } from "../ds/ui.jsx";
import { parse, verifyChain, canonical } from "../lib/canon.js";
import { replayDecisions } from "../lib/replay.js";
import { bus } from "../lib/bus.js";

const RAW = "https://raw.githubusercontent.com/Jaydearcadian/Minute-book/main/";
const SOURCES = ["this page's copy", "GitHub, right now", "your own file"];
const wait = (ms) => new Promise((r) => setTimeout(r, bus.reduce ? 0 : ms));
const lines = (text) => text.split("\n").filter((l) => l.trim());

function parseAll(text) {
  const out = [], ls = lines(text);
  ls.forEach((l, i) => { try { out.push(parse(l)); } catch { throw new Error(`line ${i + 1} is not valid JSON`); } });
  return out;
}

// The logbook section's "Check it yourself" panel: three independent checks on a logbook the
// visitor chooses, run entirely in the browser.
export function SelfCheck({ snap }) {
  const [src, setSrc] = useState(SOURCES[1]);
  const [file, setFile] = useState(null);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pick = useRef();

  const load = async () => {
    if (src === SOURCES[0]) return { text: await (await fetch("data/ledger.jsonl")).text(), from: "the copy this page was built with" };
    if (src === SOURCES[1]) {
      const r = await fetch(RAW + "board/ledger.jsonl", { cache: "no-store" });
      if (!r.ok) throw new Error("GitHub answered " + r.status);
      return { text: await r.text(), from: "board/ledger.jsonl on GitHub (main)", github: true };
    }
    if (!file) throw new Error("choose a ledger.jsonl file first");
    return { text: await file.text(), from: file.name };
  };

  const minuteCache = {};
  const rulesFor = async (m) => {
    if (snap.minutes[String(m)]) return snap.minutes[String(m)];
    if (!(m in minuteCache)) {   // a minute published after this page was built: read it from GitHub
      try {
        const r = await fetch(RAW + "board/minutes/" + String(m).padStart(4, "0") + ".json", { cache: "no-store" });
        const d = r.ok ? await r.json() : null;
        minuteCache[m] = d ? { rules: d.rules, sha: d.mandate_sha256 } : null;
      } catch { minuteCache[m] = null; }
    }
    return minuteCache[m];
  };

  const run = async () => {
    setBusy(true); setErr(""); setRes(null);
    try {
      const got = await load();
      const rows = parseAll(got.text);
      if (bus.tamper && rows[bus.tamper - 1]) {
        const r = rows[bus.tamper - 1];
        rows[bus.tamper - 1] = { ...r, decision: r.decision === "DENY" ? "ALLOW" : "DENY" };
      }
      const head = rows[rows.length - 1];
      const out = { from: got.from, n: rows.length, head: head ? head.sha256 : "", tampered: !!bus.tamper && rows.length >= bus.tamper, checks: [] };
      setRes({ ...out });

      await wait(250);
      const chain = await verifyChain(rows);
      out.checks.push({ name: "Every entry is linked to the one before it, and its hash is right",
        ok: chain.ok, detail: chain.ok ? `${chain.rows} of ${chain.rows} entries check out` : `fails at entry ${pad(chain.first)}; nothing after it can be trusted` });
      setRes({ ...out });

      await wait(350);
      const rp = await replayDecisions(rows, rulesFor);
      out.checks.push({ name: "Every recorded decision comes out the same when the rules run again",
        ok: !rp.bad.length, detail: !rp.bad.length ? `${rp.checked} of ${rp.checked} decisions match` : `${rp.checked - rp.bad.length} of ${rp.checked} match; first difference at entry ${pad(rp.bad[0].seq)}: ${rp.bad[0].why}` });
      setRes({ ...out });

      if (src !== SOURCES[0]) {
        await wait(350);
        const mine = parseAll(await (await fetch("data/ledger.jsonl")).text());
        const n = Math.min(mine.length, rows.length);
        let diff = 0;
        // compare whole entries, not just their stored hashes, so an edited entry shows up here too
        for (let i = 0; i < n; i++) if (canonical(mine[i]) !== canonical(rows[i])) { diff = i + 1; break; }
        out.checks.push({ name: "This page's copy matches it, entry for entry",
          ok: !diff && rows.length >= mine.length,
          detail: diff ? `the two differ at entry ${pad(diff)}` : rows.length >= mine.length
            ? `the first ${mine.length} entries are identical${rows.length > mine.length ? `; it also has ${rows.length - mine.length} newer ${rows.length - mine.length === 1 ? "entry" : "entries"}` : ""}`
            : `it has only ${rows.length} entries, the page has ${mine.length}` });
        setRes({ ...out });
      }
    } catch (e) {
      setErr(String(e.message || e));
    }
    setBusy(false);
  };

  return (
    <div className="selfcheck" id="check">
      <div className="sc-head">
        <h3>Check it yourself</h3>
        <p>Don't take this page's word for it. Pick a logbook and run three checks on it in your browser. The second check runs the gate's rules again on every stored request, the same job <code>make replay</code> does on your machine.</p>
      </div>
      <div className="sc-controls">
        <Segmented id="sc" label="Which logbook" value={src} options={SOURCES} onChange={(v) => { setSrc(v); setRes(null); setErr(""); }} />
        {src === SOURCES[2] && (
          <label className="sc-file" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) { setFile(f); setRes(null); } }}>
            <input ref={pick} type="file" accept=".jsonl,.json,.txt,text/plain" onChange={(e) => { setFile(e.target.files[0] || null); setRes(null); }} />
            <span>{file ? file.name : "Drop a ledger.jsonl here or click to choose one"}</span>
          </label>
        )}
        <button className="btn primary" onClick={run} disabled={busy || (src === SOURCES[2] && !file)}>{busy ? "Checking" : "Run the checks"}</button>
      </div>
      {src === SOURCES[2] && <p className="sc-hint">To make your own, clone the repository and run <code>make demo</code>, or use <code>board/ledger.jsonl</code> from any copy. Your file stays in your browser.</p>}
      {err && <p className="sc-err" role="alert">Could not check it: {err}</p>}
      {res && (
        <div className="sc-out" aria-live="polite">
          <p className="sc-from">Checked {res.n} entries from {res.from}. Latest entry <Hash value={res.head} label="latest entry hash" />
            {res.tampered && <b className="sc-tam"> · includes your tamper on entry {pad(bus.tamper)}</b>}</p>
          <ol>
            {res.checks.map((c) => (
              <li key={c.name} className={c.ok ? "pass" : "fail"}>
                <i aria-hidden="true" /><span className="sc-verdict">{c.ok ? "pass" : "fail"}</span>
                <div><b>{c.name}</b><span>{c.detail}</span></div>
              </li>
            ))}
            {busy && <li className="wait"><i aria-hidden="true" /><span className="sc-verdict">…</span><div><b>Working</b></div></li>}
          </ol>
        </div>
      )}
    </div>
  );
}
