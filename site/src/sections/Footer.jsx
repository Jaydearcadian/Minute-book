import { useEffect, useRef } from "react";
import gsap from "gsap";
import { Goo, MAX_DRIPS } from "../nav/goo.js";
import { Hash } from "../ds/ui.jsx";
import { bus, on } from "../lib/bus.js";
import { Spring, rng } from "../lib/spring.js";

const REPO = "https://github.com/Jaydearcadian/Minute-book";
const H = 150;

function Sneaker({ flip }) {
  return (
    <svg viewBox="0 0 72 46" width="62" height="40" aria-hidden="true" overflow="visible">
      <g transform={flip ? "translate(72 0) scale(-1 1)" : undefined}>
        <path d="M10 2h16v10H10z" fill="var(--sheet)" stroke="#0E1014" strokeWidth="2" />
        <path d="M9 12h18v10c10 1.5 22 4 30 8.5 5 2.8 8 5.6 8 8.5H9Z" fill="#3A465A" stroke="#0E1014" strokeWidth="2" strokeLinejoin="round" />
        <path d="M44 27c6 1 12 4 15 7" fill="none" stroke="#5A6A82" strokeWidth="2" strokeLinecap="round" />
        <path d="M27 21l5-3M32 23l5-3M37 25l5-3" stroke="#E6EDF2" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="25" r="4.5" fill="#E6EDF2" stroke="#0E1014" strokeWidth="1.6" />
        <path d="M6 39h60c2 0 3 1.5 3 3s-1 3-3 3H8c-2.4 0-4-1.4-4-3s.6-3 2-3Z" fill="#F4F1EA" stroke="#0E1014" strokeWidth="2" />
      </g>
    </svg>
  );
}

// 08 · The hem: the bottom of the sheet, dripping. Two sneakers tap underneath; click one and it kicks.
export function Footer({ snap }) {
  const canvas = useRef(), wrap = useRef(), shoes = useRef([]);
  useEffect(() => {
    const goo = Goo.create(canvas.current);
    if (!goo) { wrap.current.classList.add("no-goo"); return; }
    const R = rng(21), moodS = new Spring(bus.mood === "post" ? 1 : 0, 60, 15.5), tamS = new Spring(bus.tamper ? 1 : 0, 120, 16);
    const offs = [on("mood", (m) => moodS.set(m === "post" ? 1 : 0)), on("tamper", (t) => tamS.set(t ? 1 : 0))];
    let drips = [], visible = false, t = 0;
    const pack = new Float32Array(MAX_DRIPS * 4);
    const make = () => { const n = innerWidth < 760 ? 12 : 26; drips = Array.from({ length: n }, (_, i) => ({ u: (i + 0.5 + (R() - 0.5) * 0.7) / n, w: 8 + R() * 9, L: 8 + R() * 50, ph: R() * 6, sp: 0.4 + R() * 0.7 })); };
    make();
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(wrap.current);
    const tick = (_t, d) => {
      if (!visible) return;
      const dt = Math.min(0.05, (d || 16.7) / 1000); t += dt;
      const w = wrap.current.clientWidth;
      drips.forEach((q, i) => pack.set([q.u * w, 26, q.L * (0.75 + 0.25 * Math.sin(t * q.sp + q.ph)) + (bus.reduce ? 0 : Math.abs(bus.vel) * 0.6), q.w], i * 4));
      goo.resize(w, H, Math.min(devicePixelRatio || 1, 1.75));
      goo.render({ bar: [-40, -60, w + 40, 26], radius: 18, drips: pack, nDrip: drips.length, drops: new Float32Array(4), nDrop: 0, blob: [0, 0, 0], mood: moodS.step(dt), tamper: tamS.step(dt), time: t });
    };
    gsap.ticker.add(tick);
    addEventListener("resize", make);
    // the sneakers tap out of step
    const taps = shoes.current.map((el, i) => el && !bus.reduce && gsap.to(el.querySelector("svg"), { rotate: i ? 8 : -8, transformOrigin: i ? "20% 95%" : "80% 95%", duration: 0.18, repeat: -1, yoyo: true, repeatDelay: 0.9 + i * 0.35, ease: "power1.inOut" }));
    return () => { gsap.ticker.remove(tick); io.disconnect(); removeEventListener("resize", make); offs.forEach((f) => f()); taps.forEach((x) => x && x.kill()); };
  }, []);
  const kick = (i) => {
    const el = shoes.current[i]; if (!el || bus.reduce) return;
    gsap.timeline().to(el, { rotate: i ? 36 : -36, x: i ? 14 : -14, y: -10, duration: 0.14, ease: "power2.out" }).to(el, { rotate: 0, x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.35)" });
  };
  return (
    <footer className="hem" ref={wrap}>
      <canvas className="hem-goo" ref={canvas} aria-hidden="true" />
      <div className="feet" aria-hidden="true">
        {[0, 1].map((i) => <button key={i} tabIndex={-1} className="shoe" ref={(el) => (shoes.current[i] = el)} onClick={() => kick(i)}><Sneaker flip={i === 0} /></button>)}
      </div>
      <div className="wrap hem-inner">
        <div className="label" aria-label="Care label">
          <div className="label-top"><b>MINUTE BOOK</b><span>Apache-2.0</span></div>
          <ul>
            <li>contains <a href="https://github.com/marshall/logcat-color" target="_blank" rel="noreferrer">logcat-color</a> @{snap.case.pinned.slice(0, 8)} (Apache-2.0), see NOTICE</li>
            <li>ledger head {"#" + snap.head.seq} <Hash value={snap.head.sha256} label="ledger head" /> · {snap.replay_ok ? "replay OK" : "replay FAILED"}</li>
            <li>baked {snap.generated.replace("T", " ").replace("Z", " UTC")}</li>
          </ul>
          <div className="care" aria-hidden="true"><span>do not iron</span><span>do not remove hook</span><span>wash with other ghosts</span></div>
        </div>
        <nav className="hem-links" aria-label="Project links">
          <a href={REPO} target="_blank" rel="noreferrer">Repository</a>
          <a href={REPO + "/blob/main/README.md"} target="_blank" rel="noreferrer">README</a>
          <a href={REPO + "/blob/main/evidence/bypass-suite.md"} target="_blank" rel="noreferrer">Bypass evidence</a>
          <a href={REPO + "/blob/main/site/DESIGN.md"} target="_blank" rel="noreferrer">Design system</a>
          <a href="?ds">Specimens</a>
        </nav>
        <p className="hem-made">Made for Kiroween 2026, Resurrection category, with Kiro.</p>
      </div>
    </footer>
  );
}
