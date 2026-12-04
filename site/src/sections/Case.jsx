import { useEffect, useRef, useState } from "react";
import { animate, stagger } from "animejs";
import { SectionHead, Terminal } from "../ds/ui.jsx";
import { Rider } from "../nav/ghosts.jsx";
import { bus, on, setMood } from "../lib/bus.js";

const wait = (ms) => new Promise((r) => setTimeout(r, bus.reduce ? 0 : ms));

// 05 · The case: change request #1. The only place on the page where the mood switches.
export function Case({ snap }) {
  const c = snap.case, names = c.tests.names;
  const [mood, setM] = useState(bus.mood);
  const [ran, setRan] = useState(0);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState([]);
  const dots = useRef(), burst = useRef(), termEnd = useRef();
  useEffect(() => on("mood", setM), []);
  const done = ran === names.length;

  const run = async () => {
    if (running) return;
    setRunning(true); setRan(0); setLog([]);
    for (let i = 0; i < names.length; i++) {
      await wait(i < 3 ? 160 : 55);
      setRan(i + 1);
      setLog((l) => [...l.slice(-7), names[i]]);
    }
    await wait(250);
    setRunning(false);
    setMood("post");
    if (!bus.reduce && burst.current) {
      const g = burst.current.querySelectorAll(".cg");
      animate(g, {
        opacity: [{ to: 1, duration: 80 }, { to: 0, duration: 600, delay: 900 }],
        x: () => (Math.random() - 0.5) * 900, y: () => -120 - Math.random() * 380, rotate: () => (Math.random() - 0.5) * 120,
        scale: [0.4, () => 0.8 + Math.random() * 0.9], duration: 1600, ease: "out(3)", delay: stagger(18),
      });
    }
  };
  const lightsOut = () => { setMood("night"); setRan(0); setLog([]); };

  return (
    <section className="sec case" id="case" aria-labelledby="case-h">
      <div className="wrap">
        <SectionHead n={5} kicker="The revival · change request #1" title="logcat-color, back from the dead." id="case-h">
          To test the board on real work, we used it to revive an abandoned program. logcat-color adds colour to the log output of Android phones so developers can read it. Its last commit was in 2017, it was written for Python 2, and it does not start on current Python. We copied it at commit <code>{c.pinned.slice(0, 8)}</code> (Apache-2.0 licence), and every fix went through the board.
        </SectionHead>

        <div className="case-grid">
          <div className="case-col">
            <div className="case-label dead"><span>Died</span> 2017</div>
            <Terminal title="vendor/ · the original, which nobody may edit" tone="dead">
              <span className="p">$ </span>{c.before.cmd}{"\n"}<span className="err">{c.before.out}</span>{"\n"}<span className="p">exit {c.before.exit}</span>
            </Terminal>
          </div>
          <div className="case-col">
            <div className="case-label alive"><span>Alive</span> 2026</div>
            <Terminal title="revived/ · changed only with clearances" tone="alive"
              foot={<><span className="ok">{done ? c.tests.result : running ? "running…" : "press Run the revival"}</span></>}>
              <span className="p">$ </span>python3 demo/run_suite.py .venv312 .venv313{"\n"}
              {log.map((n, i) => <span key={n + i}>{n} <span className="ok">ok</span>{"\n"}</span>)}
              {done && <span className="ok">{c.tests.ran[0]}{"\n"}OK</span>}
              <span ref={termEnd} />
            </Terminal>
            <div className="dots" ref={dots} aria-label={`${ran} of ${names.length} tests passed`}>
              {names.map((n, i) => <i key={n} className={i < ran ? "on" : ""} title={n} />)}
              <b>{ran}/{names.length}</b>
            </div>
          </div>
        </div>

        <div className="case-cta">
          {mood === "post"
            ? <button className="btn" onClick={lightsOut}>Lights out</button>
            : <button className="btn primary big" onClick={run} disabled={running}>{running ? "The board is watching" : "Run the revival"}</button>}
          <p>The output above was recorded from real runs on Python 3.12 and 3.13 when this page was built. The button replays that recording. It does not run Python in your browser.</p>
          <div className="burst" ref={burst} aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <span key={i} className="cg"><Rider /></span>)}</div>
        </div>

        <div className="case-facts">
          <div className="fact">
            <h3>What we changed</h3>
            <p className="big-num">{c.diff.files.length} code files <span className="plus">+{c.diff.insertions}</span> <span className="minus">−{c.diff.deletions}</span></p>
            <ul className="diffstat">
              {c.diff.files.map(([f, a, d]) => (
                <li key={f}><code>{f}</code><span className="bar"><i className="a" style={{ width: Math.min(100, a * 1.1) + "px" }} /><i className="d" style={{ width: Math.min(100, d * 1.1) + "px" }} /></span><span className="n">+{a} −{d}</span></li>
              ))}
            </ul>
          </div>
          <div className="fact">
            <h3>What came back</h3>
            <ul className="plain">
              <li>The part that reads the phone's log. It used <code>asyncore</code>, which Python 3.12 removed, and now uses <code>selectors</code></li>
              <li>Every log format, the filters, the profiles and the option to keep running when the phone disconnects</li>
              <li>All {names.length} of the original tests, passing on Python 3.12 and 3.13</li>
            </ul>
            <h3>What stayed dead</h3>
            <ul className="plain">
              <li>Python 2 support</li>
              <li>A bug in the original: the program freezes if the terminal reports a width of zero. We left it and wrote it down.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
