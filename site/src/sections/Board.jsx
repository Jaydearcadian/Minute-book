import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SectionHead, Hash, Mug, pad } from "../ds/ui.jsx";
import { Rider } from "../nav/ghosts.jsx";

gsap.registerPlugin(ScrollTrigger);

// 02 · The board: four steps on a pinned horizontal track. Scroll scrubs each step's drawing.
export function Board({ snap }) {
  const root = useRef(), track = useRef(), rail = useRef();
  const last = String(Math.max(...Object.keys(snap.minutes).map(Number)));
  const m = snap.minutes[last], ex = snap.example;
  const lines = [
    "```mandate",
    "{",
    `  "frozen": [${m.rules.frozen.slice(0, 2).map((p) => `"${p}"`).join(", ")}, …],`,
    `  "controlled": [${m.rules.controlled.slice(0, 2).map((p) => `"${p}"`).join(", ")}, …],`,
    `  "readonly_programs": ["cat", "ls", "grep", …],`,
    `  "operator_commands": ["python3 board/cli.py"]`,
    "}",
    "```",
  ];

  useEffect(() => {
    const el = root.current, mm = gsap.matchMedia();
    // one drawing per step; each takes a timeline, a start time and the element to search in
    const parts = [
      (tl, t, q) => {  // the mandate types itself
        tl.fromTo(q(".type-line"), { "--p": 0 }, { "--p": 1, duration: 0.5, stagger: 0.14, ease: "none" }, t);
        tl.fromTo(q(".spec .caret"), { opacity: 1 }, { opacity: 0, duration: 0.1 }, t + 1.3);
      },
      (tl, t, q) => {  // the minute folds and gets its seal
        tl.fromTo(q(".minute-flap"), { rotateX: 0 }, { rotateX: -172, duration: 0.7, ease: "power2.inOut" }, t);
        tl.fromTo(q(".wax"), { scale: 3.2, opacity: 0, rotate: -40 }, { scale: 1, opacity: 1, rotate: -12, duration: 0.45, ease: "back.out(2.4)" }, t + 0.55);
        tl.fromTo(q(".minute-chain"), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3 }, t + 0.9);
      },
      (tl, t, q) => {  // the letter goes into the envelope and the postman takes it
        tl.fromTo(q(".env-letter"), { y: -110, rotate: -6 }, { y: 0, rotate: 0, duration: 0.6, ease: "power2.inOut" }, t);
        tl.fromTo(q(".env-flap"), { rotateX: 180 }, { rotateX: 0, duration: 0.35, ease: "power2.in" }, t + 0.55);
        tl.fromTo(q(".env-post"), { x: -160, y: -40, rotate: -18, opacity: 0 }, { x: 0, y: 0, rotate: 0, opacity: 1, duration: 0.5, ease: "power2.out" }, t + 0.2);
        tl.to(q(".env-post"), { x: 220, y: -90, rotate: 22, opacity: 0, duration: 0.5, ease: "power2.in" }, t + 1.0);
      },
      (tl, t, q) => {  // a mug drops onto the shelf and the chain links light up
        tl.fromTo(q(".shelf-new"), { y: -190, rotate: -14 }, { y: 0, rotate: 0, duration: 0.55, ease: "bounce.out" }, t);
        tl.fromTo(q(".link"), { "--on": 0 }, { "--on": 1, duration: 0.2, stagger: 0.12 }, t + 0.4);
      },
    ];
    const qs = (scope) => (sel) => scope.querySelectorAll(sel);
    mm.add({ wide: "(min-width: 900px)", reduce: "(prefers-reduced-motion: reduce)" }, (c) => {
      if (c.conditions.reduce) {
        const tl = gsap.timeline({ paused: true });
        parts.forEach((f) => f(tl, 0, qs(el)));
        tl.progress(1);
        return;
      }
      if (c.conditions.wide) {
        const dist = () => track.current.scrollWidth - innerWidth + 80;
        const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: {
          trigger: el.querySelector(".board-pin"), pin: true, start: "top top", end: () => "+=" + dist() * 1.35, scrub: 0.6, invalidateOnRefresh: true,
          onUpdate: (s) => { rail.current && rail.current.style.setProperty("--prog", s.progress.toFixed(4)); },
        } });
        tl.to(track.current, { x: () => -dist(), duration: 4 }, 0);
        [0.05, 1.05, 2.0, 2.95].forEach((t, i) => parts[i](tl, t, qs(el)));
        return;
      }
      // narrow: no pin; each card plays its own drawing when it scrolls in
      const tls = [...el.querySelectorAll(".step")].map((card, i) => { const tl = gsap.timeline({ paused: true }); parts[i](tl, 0, qs(card)); return tl; });
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { tls[Number(e.target.dataset.step) - 1].play(); io.unobserve(e.target); }
      }), { rootMargin: "0px 0px -25% 0px" });
      el.querySelectorAll(".step").forEach((card) => io.observe(card));
      return () => io.disconnect();
    });
    return () => mm.revert();
  }, []);

  return (
    <section className="sec board" id="board" ref={root} aria-labelledby="board-h">
      <div className="board-pin">
        <div className="wrap board-head">
          <SectionHead n={2} kicker="How it works" title="Four pieces of paper." id="board-h">
            A change-control board from 1971, rebuilt as a Kiro hook. Nothing here is new. That is the point.
          </SectionHead>
        </div>
        <div className="board-track" ref={track}>
          <article className="step" data-step="1">
            <div className="step-num" aria-hidden="true">1</div>
            <div className="step-art spec">
              <div className="spec-head"><span>.kiro/specs/revival/requirements.md</span></div>
              <pre>{lines.map((l, i) => <span key={i} className="type-line">{l}</span>)}<span className="caret" /></pre>
            </div>
            <h3>The mandate</h3>
            <p>A fenced <code>mandate</code> block in the spec is the only source of rules. Steering can change what the agent wants. It cannot grant it anything.</p>
          </article>

          <article className="step" data-step="2">
            <div className="step-num" aria-hidden="true">2</div>
            <div className="step-art minute">
              <div className="minute-page">
                <div className="minute-title">MINUTE {last}</div>
                <div className="minute-line">{m.reason}</div>
                <div className="minute-rule" /><div className="minute-rule short" />
                <div className="minute-chain">rules sha-256 <Hash value={m.sha} label="mandate hash" /></div>
              </div>
              <div className="minute-flap" aria-hidden="true"><div className="minute-rule" /><div className="minute-rule short" /></div>
              <div className="wax" aria-hidden="true"><span>{m.sha.slice(0, 6)}</span></div>
            </div>
            <h3>The minute</h3>
            <p>Publishing hashes the mandate into a numbered minute, chained to the one before. {Object.keys(snap.minutes).length} minutes so far. Edit the spec without publishing and every edit is refused as <code>MANDATE_DRIFT</code>.</p>
          </article>

          <article className="step" data-step="3">
            <div className="step-num" aria-hidden="true">3</div>
            <div className="step-art env">
              <div className="env-back" />
              <div className="env-letter">
                <b>CLEARANCE {ex.clear.id}</b>
                <span>{ex.path}</span>
                <span>pre-image {ex.clear.pre}…</span>
                <span>good for one edit</span>
              </div>
              <div className="env-front" />
              <div className="env-flap" />
              <div className="env-post" aria-hidden="true"><Rider /></div>
            </div>
            <h3>The clearance</h3>
            <p>The operator signs one clearance for one file, bound to the SHA-256 of the file as it is now. If the file changes first, the clearance no longer fits. Used once, it is gone.</p>
          </article>

          <article className="step" data-step="4">
            <div className="step-num" aria-hidden="true">4</div>
            <div className="step-art ledgerart">
              <div className="shelf-mugs">
                {["quiet", "deny", "operator", "allow"].map((k, i) => <Mug key={i} kind={k} ceramic={["#C9D3DD", "#E6C9CF", "#EFD9B8", "#CFD8C9"][i]} size={54} />)}
                <span className="shelf-new"><Mug kind="allow" ceramic="#ECE8DF" size={54} /></span>
              </div>
              <div className="shelf-board" />
              <div className="chain-links" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className="link" />)}</div>
              <div className="shelf-head">head {pad(snap.head.seq)} <Hash value={snap.head.sha256} label="ledger head" /></div>
            </div>
            <h3>The ledger</h3>
            <p>Every decision goes into <code>board/ledger.jsonl</code> with the inputs that produced it, each row hashed into the next. Replay re-derives all {snap.counts.decisions} decisions from those inputs.</p>
          </article>
          <div className="track-end" aria-hidden="true" />
        </div>
        <div className="wrap board-foot">
          <div className="rail" ref={rail} aria-hidden="true"><i /><b /><b /><b /><b /></div>
          <p className="tagline"><span>Steering changes intent.</span> <span>Hooks bound authority.</span></p>
        </div>
      </div>
    </section>
  );
}
