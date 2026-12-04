// The living design system: every token and shared component, rendered by the real code.
// Open with ?ds. The written rules are in site/DESIGN.md.
import { useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import { SectionHead, Stamp, slam, RetroDialog, Hash, Check, Segmented, Terminal, Slip, Mug } from "./ui.jsx";
import { KINDS } from "../lib/faces.js";
import { Rider, Peeker, Sitter, Mark, MugIcon } from "../nav/ghosts.jsx";
import { setMood, setTamper, bus } from "../lib/bus.js";

const SW = [
  ["Night", [["--night-950", "stage"], ["--night-900", "bg"], ["--night-800", "surface"], ["--night-700", "line"], ["--fog-300", "muted"], ["--fog-100", "text"]]],
  ["Sheet", [["--sheet-100", "sheet hi"], ["--sheet-200", "sheet (nav fill)"], ["--sheet-400", "sheet shade"], ["--ink-900", "ink on sheet"], ["--ink-700", "ink muted"], ["--void", "void (faces)"]]],
  ["Signals", [["--ecto", "allow · ok"], ["--rose", "deny"], ["--spirit", "violation"], ["--pumpkin", "operator · primary"], ["--hex", "tamper"], ["--ice", "frozen"]]],
  ["Pumpkin Post", [["--amber", "post bg"], ["--cream", "post surface"], ["--cream-200", "post chip"], ["--cocoa", "post text"], ["--cocoa-600", "post muted"], ["--paper", "paper slip"]]],
];
const TYPE = [
  ["hero", "var(--fs-hero)", "Every agent edit", { fontWeight: 800, fontVariationSettings: "var(--vf-display)", lineHeight: 0.84 }],
  ["d1", "var(--fs-d1)", "Four pieces of paper.", { fontWeight: 800, fontVariationSettings: "var(--vf-display)", lineHeight: 0.88 }],
  ["d2", "var(--fs-d2)", "What the board cannot do.", { fontWeight: 800, fontVariationSettings: "var(--vf-display)", lineHeight: 0.95 }],
  ["h3", "var(--fs-h3)", "The clearance", { fontWeight: 800, fontVariationSettings: '"wdth" 80, "opsz" 36' }],
  ["lede", "var(--fs-lede)", "A hook stops the edit, a human signs a single-use clearance.", {}],
  ["body", "var(--fs-body)", "Every decision lands in a ledger anyone can replay.", {}],
  ["mono", "var(--fs-mono)", "DENY · NO_CLEARANCE · ledger #0324", { fontFamily: "var(--mono)" }],
  ["pixel", "18px", "Why this happen becuz no clearance.", { fontFamily: "var(--pixel)", fontVariantLigatures: "none" }],
];
const MOTION = [
  ["Slam", "k 900 · c 34", "stamps landing, the dialog arriving", "slam"],
  ["Snap", "k 420 · c 30", "UI state: segmented pill, chips, drawer", "snap"],
  ["Drift", "k 120 · c 11", "ghosts following, the hover blob, the rider", "drift"],
  ["Eyes first", "k 600 · c 40", "eyes move before bodies do", "eyes"],
  ["Dock", "k 150 · c 21", "the nav bar docking into the pill", "dock"],
  ["Mood", "k 60 · c 15.5", "Night to Pumpkin Post, about 1.2 s", "mood"],
];

export function Specimens() {
  const [dlg, setDlg] = useState(null);
  const [seg, setSeg] = useState("str_replace");
  const [c1, setC1] = useState(true), [c2, setC2] = useState(false);
  const stamps = useRef([]), box = useRef();
  return (
    <main className="ds">
      <div className="wrap">
        <SectionHead n={0} kicker="Design system · living specimens" title="Minute Book, by the piece.">
          Every specimen here is the production component, not a picture of it. Rules and reasons are in <code>site/DESIGN.md</code>. <a href="./">Back to the page</a>.
        </SectionHead>
        <div className="ds-tools">
          <button className="btn" onClick={() => setMood(bus.mood === "post" ? "night" : "post")}>Toggle mood</button>
          <button className="btn" onClick={() => setTamper(bus.tamper ? null : 147)}>Toggle tamper</button>
        </div>

        <h3 className="ds-h">Colour</h3>
        {SW.map(([g, list]) => (
          <div key={g} className="ds-row"><div className="ds-label">{g}</div>
            <div className="swatches">{list.map(([v, n]) => <div key={v} className="sw"><i style={{ background: `var(${v})` }} /><b>{n}</b><code>{v}</code></div>)}</div>
          </div>
        ))}
        <div className="ds-row"><div className="ds-label">Rim</div><div className="rims"><i style={{ background: "var(--rim-night)" }} /><i style={{ background: "var(--rim-post)" }} /><i style={{ background: "var(--hex)" }} /></div></div>

        <h3 className="ds-h">Type</h3>
        {TYPE.map(([n, size, sample, st]) => <div key={n} className="ds-type"><code>{n}</code><span style={{ fontSize: size, ...st }}>{sample}</span></div>)}

        <h3 className="ds-h">Motion</h3>
        <div className="ds-motion">{MOTION.map(([n, k, use, cls]) => <div key={n} className="mo"><div className={"mo-ball " + cls} /><b>{n}</b><code>{k}</code><span>{use}</span></div>)}</div>

        <h3 className="ds-h">Stamps</h3>
        <div className="ds-stamps" ref={box}>
          {[["DENIED", "deny"], ["CLEARED", "allow"], ["FROZEN", "frozen"], ["RECEIVED", "operator"], ["VOID", "void"]].map(([t, tone], i) => (
            <button key={t} className="ds-stamp" onClick={() => slam(stamps.current[i], { shake: box.current, rot: i % 2 ? 6 : -8 })} aria-label={"Slam " + t}>
              <Stamp text={t} tone={tone} stampRef={(el) => (stamps.current[i] = el)} />
            </button>
          ))}
        </div>

        <h3 className="ds-h">Retro dialog</h3>
        <div className="ds-row gap">
          <button className="btn" onClick={() => setDlg("deny")}>Open deny</button>
          <button className="btn" onClick={() => setDlg("allow")}>Open cleared</button>
          <button className="btn" onClick={() => setDlg("frozen")}>Open frozen</button>
        </div>
        <div className="ds-dlg">
          <AnimatePresence>{dlg && <RetroDialog key={dlg} tone={dlg} mug={dlg === "allow" ? "allow" : "deny"} title={dlg === "allow" ? "Signed" : dlg === "frozen" ? "Frozen" : "What"}
            line={{ deny: "Why this happen\nbecuz no clearance.", allow: "Signed. Stamped.\nGo, one time.", frozen: "This one frozen.\nSince 2017. Nobody touch." }[dlg].split("\n").map((l) => <span key={l} style={{ display: "block" }}>{l}</span>)}
            code={`decide() returns ("${dlg === "allow" ? "ALLOW" : "DENY"}", "${{ deny: "NO_CLEARANCE", allow: "CLEARED", frozen: "FROZEN" }[dlg]}", ${dlg === "allow" ? '"dceae85950b8"' : "None"})`}
            buttons={[{ label: "fine", onClick: () => setDlg(null), primary: true }]} onClose={() => setDlg(null)} />}</AnimatePresence>
        </div>

        <h3 className="ds-h">Controls</h3>
        <div className="ds-row gap wrapr">
          <button className="btn primary">Primary</button><button className="btn">Secondary</button><button className="btn" disabled>Disabled</button>
          <Segmented id="ds" label="Tool" value={seg} options={["str_replace", "fs_write", "execute_bash"]} onChange={setSeg} />
        </div>
        <div className="ds-row gap wrapr">
          <Check checked={c1} onChange={setC1}>operator issued a clearance</Check>
          <Check checked={c2} onChange={setC2}>the file changed since</Check>
          <Hash value="5e53928f1b0be241ceba056b03eafafde96e217f994115b6a33480a3401b1041" label="example hash" />
          {Object.keys(KINDS).map((k) => <span key={k} className={"tag " + k}>{KINDS[k].label.toLowerCase()}</span>)}
        </div>

        <h3 className="ds-h">Paper and terminals</h3>
        <div className="ds-paper">
          <Slip tilt={-2}><span className="slip-n">erratum 1</span><h3>Taped slip</h3><p>For limits and notes. Hover sways it on its tape.</p></Slip>
          <Terminal title="real output only" tone="dead"><span className="p">$ </span>python3.12 logcat-color{"\n"}<span className="err">SyntaxError: multiple exception types must be parenthesized</span></Terminal>
        </div>

        <h3 className="ds-h">Cast</h3>
        <div className="ds-cast">
          {Object.keys(KINDS).map((k) => <figure key={k}><Mug kind={k} size={64} /><figcaption>{KINDS[k].label.toLowerCase()}</figcaption></figure>)}
          <figure><span className="cast-svg"><Rider /></span><figcaption>rider</figcaption></figure>
          <figure><span className="cast-svg"><Peeker /></span><figcaption>peeker</figcaption></figure>
          <figure><span className="cast-svg"><Sitter /></span><figcaption>sitter</figcaption></figure>
          <figure><span className="cast-svg"><Mark /></span><figcaption>mark</figcaption></figure>
          <figure><span className="cast-svg" style={{ color: "var(--ecto)" }}><MugIcon /></span><figcaption>chip mug</figcaption></figure>
        </div>
      </div>
    </main>
  );
}
