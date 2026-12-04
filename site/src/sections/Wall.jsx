import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { animate, stagger } from "animejs";
import gsap from "gsap";
import { SectionHead, Hash, Segmented, pad } from "../ds/ui.jsx";
import { mugSVG, CERAMICS, KINDS } from "../lib/faces.js";
import { parse, verifyChain, num } from "../lib/canon.js";
import { bus, on, setTamper } from "../lib/bus.js";
import { rng } from "../lib/spring.js";
import { SelfCheck } from "./SelfCheck.jsx";

const REPO = "https://github.com/Jaydearcadian/Minute-book";
const FILTERS = ["all", "ALLOW", "DENY", "VIOLATION", "OPERATOR", "ROUTINE"];
const svgCache = {};
const mug = (kind, c) => (svgCache[kind + c] ||= mugSVG(kind, c));
let ledgerP = null;
const loadLedger = () => (ledgerP ||= fetch("data/ledger.jsonl").then((r) => r.text()).then((t) => t.split("\n").filter((l) => l.trim()).map(parse)));

// 04 · The mug wall: one mug per ledger row. Verify re-hashes every row in the browser.
export function Wall({ snap }) {
  const rows = snap.rows;
  const R = useMemo(() => rng(4), []);
  const ceramics = useMemo(() => rows.map(() => CERAMICS[Math.floor(R() * CERAMICS.length)]), [rows]);
  const counts = useMemo(() => rows.reduce((a, r) => ((a[KINDS[r[2]].label] = (a[KINDS[r[2]].label] || 0) + 1), a), {}), [rows]);
  const target = snap.example.deny.seq;
  const [filter, setFilter] = useState("all");
  const [state, setState] = useState({ s: "ready" });   // ready | verifying | ok | broken
  const [tam, setTam] = useState(bus.tamper);
  const [open, setOpen] = useState(null);
  const [full, setFull] = useState(null);
  const mugs = useRef([]), lens = useRef(), shelf = useRef();

  useEffect(() => on("tamper", (t) => { setTam(t); setState({ s: "ready" }); clearMarks(); }), []);
  useEffect(() => { if (open != null) loadLedger().then((rs) => setFull(rs[open - 1])); }, [open]);
  useEffect(() => {
    if (open == null) return;
    const k = (e) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "j" || e.key === "ArrowRight") setOpen((s) => Math.min(rows.length, s + 1));
      if (e.key === "k" || e.key === "ArrowLeft") setOpen((s) => Math.max(1, s - 1));
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [open]);

  const clearMarks = () => mugs.current.forEach((m) => m && m.classList.remove("ok", "bad", "edited"));

  const verify = async () => {
    if (state.s === "verifying") return;
    clearMarks();
    const src = await loadLedger();
    const list = src.map((r) => ({ ...r }));
    if (tam) {
      const r = list[tam - 1];
      list[tam - 1] = { ...r, decision: r.decision === "DENY" ? "ALLOW" : "DENY" };
    }
    setState({ s: "verifying", at: 0 });
    // hash everything first (milliseconds), then play the sweep on a fixed clock so a slow
    // frame rate shortens the animation instead of stretching it
    const t0 = performance.now(), marks = [];
    const res = await verifyChain(list, (i, ok, why, first) => { marks.push(!!first); });
    const ms = Math.round(performance.now() - t0);
    await new Promise((done) => {
      const c = { i: 0 };
      let shown = 0;
      gsap.to(c, { i: list.length, duration: bus.reduce ? 0 : 1.6, ease: "power1.inOut", onComplete: done, onUpdate: () => {
        const to = Math.round(c.i);
        for (; shown < to; shown++) { const el = mugs.current[shown]; if (el) el.classList.add(marks[shown] ? "bad" : "ok"); }
        const el = mugs.current[Math.max(0, to - 1)];
        if (el && lens.current && shelf.current) {
          const b = el.getBoundingClientRect(), sb = shelf.current.getBoundingClientRect();
          lens.current.style.transform = `translate(${b.left - sb.left + b.width / 2}px, ${b.top - sb.top + b.height / 2}px)`;
        }
        setState({ s: "verifying", at: to });
      } });
    });
    setState({ s: res.ok ? "ok" : "broken", first: res.first, rows: res.rows, ms });
    if (!res.ok && !bus.reduce) {
      const bad = mugs.current.slice(res.first - 1).filter(Boolean);
      animate(bad, { rotate: [0, -8, 6, 0], duration: 500, delay: stagger(4) });
    }
  };

  const tamper = () => {
    if (tam) { setTamper(null); return; }
    setTamper(target);
    const el = mugs.current[target - 1];
    if (el) {
      el.classList.add("edited");
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (!bus.reduce) gsap.fromTo(el, { scale: 1.9, rotate: -20 }, { scale: 1, rotate: 0, duration: 0.9, ease: "elastic.out(1, 0.35)" });
    }
  };

  // the shelf and the table are memoised: verify updates the status many times a second
  const shelfMugs = useMemo(() => rows.map((r, i) => (
    <button key={r[0]} ref={(el) => (mugs.current[i] = el)} className={"wm k-" + r[2] + (filter !== "all" && KINDS[r[2]].label !== filter ? " dim" : "") + (open === r[0] ? " sel" : "")}
      onClick={() => setOpen(r[0])} aria-label={`row ${r[0]}, ${r[1]} ${r[4]} ${r[5]} ${r[6] || ""}`} title={`${pad(r[0])} · ${r[1]}${r[4] ? " " + r[4] : ""} · ${r[5]}${r[6] ? " · " + r[6] : ""}`}
      dangerouslySetInnerHTML={{ __html: mug(r[2], ceramics[i]) }} />
  )), [rows, filter, open]);
  const table = useMemo(() => (
    <table>
      <thead><tr><th>seq</th><th>type</th><th>tool</th><th>decision</th><th>reason</th><th>target</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[3]}</td><td>{r[4]}</td><td>{r[5]}</td><td>{r[6]}</td></tr>)}</tbody>
    </table>
  ), [rows]);

  const status = {
    ready: tam ? <>entry {pad(tam)} changed in this page · press Verify</> : <>{rows.length} entries · ready to verify</>,
    verifying: <>checking entry {pad(state.at || 0)} of {rows.length}</>,
    ok: <>all {state.rows} entries check out · {state.ms} ms</>,
    broken: <>check failed at entry {pad(state.first)} · nothing after it can be trusted</>,
  }[state.s];
  const row = open != null ? rows[open - 1] : null;

  return (
    <section className="sec wall" id="wall" aria-labelledby="wall-h">
      <div className="wrap">
        <SectionHead n={4} kicker="The logbook" title="One mug for every entry." id="wall-h">
          These are all {rows.length} entries in this project's logbook (<code>board/ledger.jsonl</code>). A grin means allowed, an angry face means refused, a crack means a file changed without permission, a monocle means a person acted, and a sleeping mug is a routine command. Verify recomputes every fingerprint in your browser. Tamper changes one old entry in this page's copy, never the real file, so you can watch the check catch it.
        </SectionHead>
        <div className="wall-bar">
          <button className="btn primary" onClick={verify} disabled={state.s === "verifying"}>{state.s === "verifying" ? "Verifying" : "Verify the chain"}</button>
          <button className={"btn" + (tam ? " hot" : "")} onClick={tamper} disabled={state.s === "verifying"}>{tam ? "Undo the tamper" : `Tamper with entry ${pad(target)}`}</button>
          <span className={"wall-status " + state.s + (tam ? " tam" : "")} role="status">{status}</span>
        </div>
        <div className="wall-filter">
          <Segmented id="wall" label="Filter rows" value={filter} options={FILTERS} onChange={setFilter} />
          <span className="legend">{FILTERS.slice(1).map((f) => <span key={f} className={"tag " + f.toLowerCase()}>{f.toLowerCase()} {counts[f] || 0}</span>)}</span>
        </div>
        <div className={"shelf" + (filter !== "all" ? " filtered" : "")} ref={shelf}>
          {shelfMugs}
          <div className={"lens" + (state.s === "verifying" ? " on" : "")} ref={lens} aria-hidden="true"><i /></div>
        </div>
        <details className="wall-table">
          <summary>Read the logbook as a table</summary>
          <div className="tbl-scroll">{table}</div>
        </details>
        <SelfCheck snap={snap} />
      </div>

      <AnimatePresence>
        {row && (
          <motion.aside key="drawer" className="drawer" role="dialog" aria-label={"Ledger row " + row[0]}
            initial={{ x: "110%", rotate: 4 }} animate={{ x: 0, rotate: 0 }} exit={{ x: "110%", rotate: 4 }} transition={{ type: "spring", stiffness: 300, damping: 30 }}>
            <div className="drawer-top">
              <span className="drawer-mug" dangerouslySetInnerHTML={{ __html: mug(row[2], ceramics[row[0] - 1]) }} />
              <div><div className="kicker">logbook entry</div><b className="drawer-seq">{pad(row[0])}</b></div>
              <button className="drawer-x" onClick={() => setOpen(null)} aria-label="Close">esc</button>
            </div>
            <dl>
              <dt>type</dt><dd><span className={"tag " + row[2]}>{row[1]}</span></dd>
              {row[3] && <><dt>tool</dt><dd><code>{row[3]}</code></dd></>}
              {row[4] && <><dt>decision</dt><dd><b>{row[4]}</b> · {row[5]}</dd></>}
              {!row[4] && row[5] && <><dt>note</dt><dd>{row[5]}</dd></>}
              {row[6] && <><dt>target</dt><dd><code>{row[6]}</code></dd></>}
              {row[7] && <><dt>clearance</dt><dd><Hash value={row[7]} n={12} label="clearance" /></dd></>}
              <dt>time</dt><dd>{new Date(row[8] * 1000).toISOString().replace("T", " ").slice(0, 19)} UTC</dd>
              <dt>prev</dt><dd>{full ? <Hash value={full.prev} label="previous row hash" /> : "…"}</dd>
              <dt>sha-256</dt><dd>{full ? <Hash value={full.sha256} label="row hash" /> : "…"}</dd>
              {full && full.inputs && <><dt>minute</dt><dd>{num(full.inputs.minute) ?? "none"} · mandate {full.inputs.mandate_ok ? "matches" : "does not match"}</dd></>}
            </dl>
            <p className="drawer-note">The page shows the tool, the decision and the file. The full entry, including any shell command, is in the repository.</p>
            <div className="drawer-foot">
              <button className="btn" onClick={() => setOpen(Math.max(1, row[0] - 1))} aria-label="Previous row">k · prev</button>
              <button className="btn" onClick={() => setOpen(Math.min(rows.length, row[0] + 1))} aria-label="Next row">next · j</button>
              <a className="btn" href={`${REPO}/blob/main/board/ledger.jsonl#L${row[0]}`} target="_blank" rel="noreferrer">GitHub line {row[0]}</a>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </section>
  );
}
