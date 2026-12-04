import { useRef } from "react";
import { SectionHead, Slip, useReveal, pad } from "../ds/ui.jsx";

// 06 · Errata: what the gate cannot do, said plainly (mirrors .kiro/steering/limits.md).
const LIMITS = [
  ["Some shell tricks get past it", <>If a command builds a file name while it runs (<code>{"d=re; …${d}vived"}</code>), the gate cannot see the name in advance. Two symlink tricks have the same effect. The check after each action records all three as violations.</>],
  ["Anyone can switch it off", <>The hooks are files in the repository, and deleting them stops the gate. The logbook checks (<code>verify</code> and <code>replay</code>) still find every change made without a clearance. Blocking needs the hooks. Detecting does not.</>],
  ["A crash must not mean yes", <>If a hook crashes with exit code 1, Kiro lets the action go ahead. Our wrapper turns every error into exit code 2, which blocks it. Without the wrapper, a crash would let edits through.</>],
  ["It has to be fast", <>In our tests Kiro did not stop a hook that ran too long, so a slow gate would hold up the assistant.</>],
  ["Edits by hand are not blocked", <>Hooks run for the assistant's actions, not for a person saving a file. Those edits show up only in the after-the-fact check.</>],
  ["The assistant could approve itself", <>In Kiro Web the person and the assistant use the same terminal, so nothing technical stops the assistant from running the approval command. Every approval is written to the logbook, where a reviewer can see it.</>],
];

export function Errata({ snap }) {
  const root = useRef();
  useReveal(root);
  const vio = snap.rows.filter((r) => r[1] === "VIOLATION");
  const b = snap.bypass.attempts;
  const blocked = b.filter((a) => !a.landed).length, caught = b.filter((a) => a.landed && a.caught).length;
  return (
    <section className="sec errata" id="errata" ref={root} aria-labelledby="errata-h">
      <div className="wrap">
        <SectionHead n={6} kicker="Limits" title="What the board cannot do." id="errata-h">
          We tested each of these gaps and wrote it down.
        </SectionHead>
        <div className="slips">
          {LIMITS.map(([h, p], i) => (
            <Slip key={h} tilt={[-2.2, 1.6, -1, 2.4, -1.8, 1.1][i]} data-rise={i}>
              <span className="slip-n">erratum {i + 1}</span>
              <h3>{h}</h3><p>{p}</p>
            </Slip>
          ))}
        </div>

        <div className="err-grid">
          <div className="err-card" data-rise="1">
            <h3>{vio.length} cracked mugs</h3>
            <p>A cracked mug is a file that changed without a clearance, or that the check believed had. All of them came from building the board itself. Six are from early on: two when the hook files were created before the board recorded their starting state, three from a timing bug when several actions ran at once, and one from a bug in the order the check read its files. The other 67 (entries #0532 to #0599) are false alarms from one moment: the new redact command was rewriting the logbook while the after-action check read it, so the check saw no record of any file and flagged every one. The redact command now waits for the check's lock. Every bug is fixed, and every entry stays.</p>
            <ul className="vio">{vio.map((r) => <li key={r[0]}><b>{pad(r[0])}</b> <code>{r[6]}</code> <span>{r[3]}</span></li>)}</ul>
          </div>
          <div className="err-card" data-rise="2">
            <h3>The bypass suite</h3>
            <p>We tried {b.length} ways to get around the board, each one twice: with the board on, and with its protection removed. With the board on, it refused {blocked} and caught the other {caught} afterwards.</p>
            <div className="bypass" role="table" aria-label="Bypass attempts">
              <div className="bp-row bp-h" role="row"><span role="columnheader">#</span><span role="columnheader">attempt</span><span role="columnheader">board on</span><span role="columnheader">board off</span></div>
              {b.map((a) => (
                <div className="bp-row" role="row" key={a.id} title={a.note || a.attempt}>
                  <span role="cell">{a.id}</span><span role="cell">{a.attempt}</span>
                  <span role="cell" className={a.landed ? "late" : "stop"}>{a.landed ? "got through, caught by " + (a.caught || "nothing") : "refused: " + a.reason}</span>
                  <span role="cell" className="ctl">{a.control_landed == null ? "not run" : a.control_landed ? "got through, caught by " + (a.control_caught || "nothing") : "refused"}</span>
                </div>
              ))}
            </div>
            <p className="src">Full results: <code>evidence/bypass-suite.md</code>. Run them again with <code>make bypass</code>.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
