import { useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import gsap from "gsap";
import { SectionHead, RetroDialog, Stamp, slam, Check, Segmented } from "../ds/ui.jsx";
import { decide } from "../lib/decide.js";
import { bus } from "../lib/bus.js";
import { Sitter } from "../nav/ghosts.jsx";
import { lenis } from "../lib/scroll.js";

const TOOLS = ["str_replace", "fs_write", "delete_file", "execute_bash"];
// The pre-image of the file "as it is now" in this simulation, and a different one for "changed since".
const NOW = "da3b3ad6f0c1e2b4a59d8c7e6f1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c";
const CHANGED = "5f1e0d2c3b4a59687766554433221100ffeeddccbbaa99887766554433221100";

// One clerk line per reason code. The code underneath is decide()'s output, verbatim.
const CLERK = {
  NO_CLEARANCE: ["What", "Why this happen\nbecuz no clearance."],
  FROZEN: ["Frozen", "This one frozen.\nSince 2017. Nobody touch."],
  PRE_IMAGE_MISMATCH: ["What", "File not same file.\nClearance was for other file."],
  STALE_MANDATE: ["What", "Clearance from old minute.\nBoard has moved on."],
  ALREADY_CONSUMED: ["What", "Clearance already eaten.\nOne edit. No refunds."],
  SHELL_TOUCHES_GOVERNED: ["What", "Shell trick seen.\nForm 27-B required."],
  SHELL_UNPARSEABLE: ["What", "Board cannot read this.\nBoard says no."],
  MANDATE_DRIFT: ["What", "Spec changed, minute not.\nPublish first."],
  CLEARED: ["Signed", "Signed. Stamped.\nGo, one time."],
  UNGOVERNED: ["OK", "Not board business.\nCarry on."],
  READONLY_COMMAND: ["OK", "Only looking.\nLooking is free."],
  OPERATOR_COMMAND: ["OK", "Operator speaking.\nBoard listens."],
  TEST_COMMAND: ["OK", "Tests allowed.\nTests are good."],
  GIT_COMMAND: ["OK", "Git allowed.\nBoard likes history."],
  SHELL_UNGOVERNED: ["OK", "Board sees nothing\ngoverned here."],
  EMPTY_COMMAND: ["OK", "Nothing asked.\nNothing given."],
  NO_TARGET: ["OK", "No file named.\nNothing to sign."],
};

// Suggestions: together they reach every reason code the console can produce.
const SUGGEST = [
  { label: "revived/README.md", tool: "str_replace", path: "revived/README.md" },
  { label: "vendor/ original", tool: "fs_write", path: "vendor/logcat-color/logcat-color" },
  { label: "the gate hook itself", tool: "fs_write", path: ".kiro/hooks/board-gate.json" },
  { label: "the ledger", tool: "delete_file", path: "board/ledger.jsonl" },
  { label: "site/ (ungoverned)", tool: "fs_write", path: "site/src/main.jsx" },
  { label: "sed -i on revived/", tool: "execute_bash", path: "sed -i 's/2017/2026/' revived/README.md" },
  { label: "cat (read only)", tool: "execute_bash", path: "cat revived/README.md" },
  { label: "operator CLI", tool: "execute_bash", path: "python3 board/cli.py status" },
  { label: "path built at runtime", tool: "execute_bash", path: "d=re; echo hi >> ${d}vived/README.md", limit: true },
];

export function Gate({ snap }) {
  const last = Math.max(...Object.keys(snap.minutes).map(Number));
  const rules = snap.minutes[String(last)].rules;
  const [tool, setTool] = useState("str_replace");
  const [path, setPath] = useState("revived/README.md");
  const [sit, setSit] = useState({ issued: false, changed: false, republished: false, used: false, drift: false });
  const [res, setRes] = useState(null);
  const [n, setN] = useState(0);
  const desk = useRef(), stamp = useRef(), slip = useRef();
  const shell = tool === "execute_bash";

  const proposal = useMemo(() => shell
    ? { tool, command: path, cwd: ".", targets: [] }
    : { tool, command: null, cwd: ".", targets: [{ path: path.replace(/^\.?\//, ""), pre: sit.changed ? CHANGED : NOW }] }, [tool, path, sit, shell]);
  const clearances = useMemo(() => (!sit.issued || shell ? [] : [{
    id: "c1ea7a9ce000", path: proposal.targets[0].path, minute: sit.republished ? last - 1 : last, pre_image: NOW, status: sit.used ? "consumed" : "open",
  }]), [sit, shell, proposal, last]);

  const submit = async (e) => {
    e && e.preventDefault();
    const out = decide(rules, last, !sit.drift, proposal, clearances);
    setRes(null); setN((k) => k + 1);
    // one column: bring the desk into view so the answer is not below the fold
    if (innerWidth < 900 && desk.current) { if (lenis) lenis.scrollTo(desk.current, { offset: -90, duration: 0.8 }); else desk.current.scrollIntoView({ block: "start" }); }
    if (!bus.reduce) await new Promise((r) => gsap.fromTo(slip.current, { x: -260, y: 30, rotation: -14, opacity: 0 }, { x: 0, y: 0, rotation: -3, opacity: 1, duration: 0.55, ease: "power3.out", onComplete: r }));
    else gsap.set(slip.current, { opacity: 1 });
    const reason = out[1], deny = out[0] === "DENY";
    const tone = reason === "FROZEN" ? "frozen" : deny ? "deny" : "allow";
    setRes({ out, tone, text: reason === "FROZEN" ? "FROZEN" : deny ? "DENIED" : reason === "CLEARED" ? "CLEARED" : "ALLOWED", limit: SUGGEST.find((s) => s.path === path)?.limit && !deny });
    requestAnimationFrame(() => slam(stamp.current, { shake: desk.current, rot: deny ? -9 : 6 }));
  };
  const pick = (s) => { setTool(s.tool); setPath(s.path); setRes(null); gsap.set(slip.current, { opacity: 0 }); };
  const toggle = (k) => (v) => setSit((x) => ({ ...x, [k]: v, ...(k === "issued" && !v ? { changed: false, republished: false, used: false } : {}) }));
  const fmt = (o) => `(${o.map((v) => (v == null ? "None" : `"${v}"`)).join(", ")})`;

  return (
    <section className="sec gate" id="gate" aria-labelledby="gate-h">
      <div className="wrap">
        <SectionHead n={3} kicker="Try it" title="Try to get past the gate." id="gate-h">
          Fill in an action the assistant might attempt and submit it. Your browser runs the same decision rules as the real hook: <code>board/decide.py</code>, rewritten in JavaScript and loaded with minute {last}'s rules. Before this page was published, the JavaScript version gave the same answer as the original for {snap.parity?.matching ?? "every"} of the {snap.parity?.checked ?? "recorded"} decisions in the logbook.
        </SectionHead>
        <div className="gate-grid">
          <form className="form27" onSubmit={submit} aria-describedby="form-note">
            <div className="form-head"><b>FORM 27-B</b><span>request to edit a file</span></div>
            <fieldset>
              <legend>tool</legend>
              <Segmented id="tool" label="Tool" value={tool} options={TOOLS} onChange={(t) => { setTool(t); setRes(null); if ((t === "execute_bash") !== shell) setPath(t === "execute_bash" ? "sed -i 's/2017/2026/' revived/README.md" : "revived/README.md"); }} />
            </fieldset>
            <fieldset>
              <legend><label htmlFor="gate-path">{shell ? "command" : "path"}</label></legend>
              <input id="gate-path" className="field" value={path} onChange={(e) => { setPath(e.target.value); setRes(null); }} spellCheck={false} autoComplete="off" />
              <div className="suggest" aria-label="Try one of these">{SUGGEST.map((s) => <button type="button" key={s.label} className={"sg" + (s.path === path ? " on" : "")} onClick={() => pick(s)}>{s.label}</button>)}</div>
            </fieldset>
            <fieldset>
              <legend>what else is true</legend>
              <div className="checks">
                <Check checked={sit.drift} onChange={toggle("drift")}>someone edited the rules without publishing them</Check>
                <Check checked={sit.issued} onChange={toggle("issued")} disabled={shell}>a person issued a clearance for this file</Check>
                <Check checked={sit.changed} onChange={toggle("changed")} disabled={shell || !sit.issued}>the file changed after the clearance was issued</Check>
                <Check checked={sit.republished} onChange={toggle("republished")} disabled={shell || !sit.issued}>new rules were published after it</Check>
                <Check checked={sit.used} onChange={toggle("used")} disabled={shell || !sit.issued}>the clearance has already been used</Check>
              </div>
            </fieldset>
            <button className="btn primary submit" type="submit">Submit to the board</button>
            <p className="form-note" id="form-note">This runs in your browser and sends nothing anywhere.</p>
          </form>

          <div className="gate-desk" ref={desk} aria-live="polite">
            <div className="desk-slip" ref={slip} aria-hidden="true">
              <div className="slip-head">PROPOSAL #{String(n).padStart(3, "0")}</div>
              <div className="slip-row"><span>tool</span><b>{tool}</b></div>
              <div className="slip-row"><span>{shell ? "cmd" : "path"}</span><b>{path}</b></div>
              {!shell && <div className="slip-row"><span>pre</span><b>{(sit.changed ? CHANGED : NOW).slice(0, 12)}…</b></div>}
            </div>
            <div className="desk-stamp"><Stamp stampRef={stamp} text={res ? res.text : ""} tone={res ? res.tone : "deny"} style={{ opacity: 0 }} /></div>
            <AnimatePresence>
              {res && (
                <RetroDialog key={n} className="desk-dlg" title={CLERK[res.out[1]]?.[0] || "Board"} tone={res.tone === "frozen" ? "frozen" : res.tone} mug={res.out[0] === "DENY" ? "deny" : "allow"}
                  line={<span style={{ whiteSpace: "pre-line" }}>{CLERK[res.out[1]]?.[1] || res.out[1]}</span>}
                  code={<>decide() returns {fmt(res.out)}{res.limit && <><br />Known limit: the gate cannot read a file name that the command builds while it runs. The check after each action records this as a VIOLATION (bypass suite, attempt 6).</>}</>}
                  buttons={[{ label: "again", onClick: () => submit(), primary: true }, { label: "fine", onClick: () => setRes(null) }]} onClose={() => setRes(null)} />
              )}
            </AnimatePresence>
            {!res && <><div className="clerk-wait" aria-hidden="true"><Sitter /><span className="tray">IN</span></div><p className="desk-empty">The clerk is waiting. Fill in the form or pick a suggestion, then press Submit.</p></>}
          </div>
        </div>
      </div>
    </section>
  );
}
