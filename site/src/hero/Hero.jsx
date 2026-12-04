import { useEffect, useRef, useState, lazy, Suspense } from "react";
import { motion, AnimatePresence } from "motion/react";
import { animate, spring } from "animejs";
import gsap from "gsap";
import lottie from "lottie-web";
import { bus } from "../lib/bus.js";
import { scrollTo } from "../lib/scroll.js";
import { mugSVG, KINDS } from "../lib/faces.js";
import { postmanLottie } from "../lib/lottie-postman.js";

const Scene = lazy(() => import("./Scene.jsx"));
const wait = (ms) => new Promise((r) => setTimeout(r, bus.reduce ? Math.min(ms, 60) : ms));
const pad = (n) => "#" + String(n).padStart(4, "0");

function Arrow() {
  return <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 2v11M3 8.5 8 13.5l5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function Hero({ snap }) {
  const ex = snap.example;
  const overlay = useRef(), slip = useRef(), stamp = useRef(), letter = useRef(), postman = useRef(), postAnim = useRef(), stage = useRef(), tip = useRef();
  const [phase, setPhase] = useState("idle");     // idle | proposing | denied | delivering | cleared
  const [stampText, setStampText] = useState("DENIED");
  const [toast, setToast] = useState(false);
  const [ready, setReady] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  // stop rendering the 3D desk while it is off screen
  useEffect(() => { const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting)); io.observe(stage.current); return () => io.disconnect(); }, []);
  const busy = phase !== "idle" && phase !== "cleared" && phase !== "denied";

  useEffect(() => {
    bus.scene.overlay = overlay.current;
    bus.scene.tip = (row, ev) => {
      const el = tip.current; if (!el) return;
      if (!row) { el.style.opacity = 0; return; }
      const box = stage.current.getBoundingClientRect();
      el.style.opacity = 1;
      el.style.transform = `translate(${ev.clientX - box.left + 14}px, ${ev.clientY - box.top + 14}px)`;
      el.querySelector("b").textContent = pad(row.seq) + " · " + KINDS[row.kind].label;
      el.querySelector("span").textContent = row.label;
    };
    postAnim.current = lottie.loadAnimation({ container: postman.current, renderer: "svg", loop: true, autoplay: !bus.reduce, animationData: postmanLottie() });
    return () => { bus.scene.overlay = null; bus.scene.tip = null; postAnim.current && postAnim.current.destroy(); };
  }, []);

  const slam = (text, color) => {
    setStampText(text);
    const el = stamp.current; el.style.color = color;
    if (bus.reduce) { el.style.opacity = 1; el.style.transform = "translate(-50%,-50%) rotate(-8deg)"; return; }
    animate(el, { opacity: [0, 1], scale: [2.6, 1], rotate: [text === "DENIED" ? -24 : 20, text === "DENIED" ? -9 : 6], ease: spring({ stiffness: 360, damping: 15 }) });
    gsap.fromTo(stage.current, { x: -7, y: 3 }, { x: 0, y: 0, duration: 0.45, ease: "elastic.out(1, 0.3)" });
  };

  const tryEdit = async () => {
    if (busy) return;
    setToast(false); setPhase("proposing");
    gsap.set(stamp.current, { opacity: 0 });
    gsap.set(letter.current, { opacity: 0 });
    await new Promise((r) => gsap.fromTo(slip.current, { x: "-60vw", rotation: -16, opacity: 1 },
      { x: 0, rotation: -4, duration: bus.reduce ? 0.01 : 1.0, ease: "power3.out", onComplete: r }));
    slam("DENIED", "#FF2D75");
    bus.scene.squint = 1; setTimeout(() => (bus.scene.squint = 0), 650);
    await wait(420);
    setPhase("denied");
  };

  const fine = () => { setPhase("idle"); gsap.to([slip.current, stamp.current], { opacity: 0, duration: 0.35 }); };

  const askBoard = async () => {
    setPhase("delivering");
    const pm = postman.current;
    gsap.to(stamp.current, { opacity: 0, duration: 0.3, delay: 0.5 });
    // the postman flies in with a letter bound to the real clearance
    await new Promise((r) => gsap.timeline({ onComplete: r })
      .fromTo(pm, { x: "70vw", y: -260, rotation: 14, opacity: 1 }, { x: 40, y: -150, rotation: -6, duration: bus.reduce ? 0.01 : 1.15, ease: "power2.out" })
      .set(letter.current, { opacity: 1, x: 60, y: -120, rotation: 18 })
      .to(letter.current, { x: 0, y: -8, rotation: -3, duration: bus.reduce ? 0.01 : 0.55, ease: "bounce.out" }, "+=0.05")
      .to(pm, { x: "80vw", y: -320, rotation: 18, duration: bus.reduce ? 0.01 : 0.9, ease: "power2.in" }, "+=0.15"));
    slam("CLEARED", "#B8FF3C");
    await wait(650);
    gsap.to([slip.current, letter.current], { x: "+=48vw", y: "-=40", rotation: 22, opacity: 0, duration: bus.reduce ? 0.01 : 0.7, ease: "power2.in" });
    gsap.to(stamp.current, { opacity: 0, duration: 0.4, delay: 0.25 });
    bus.scene.dropMug && bus.scene.dropMug({ seq: ex.allow.seq, kind: "allow", label: `${ex.allow.tool} · CLEARED · ${ex.path}` });
    setPhase("cleared"); setToast(true);
  };

  return (
    <header className="hero" id="top">
      <div className="hero-stage" ref={stage}>
        <Suspense fallback={null}><Scene rows={snap.mugs} onReady={() => setReady(true)} active={onScreen} /></Suspense>
        <div className={"hero-poster" + (ready ? " gone" : "")} aria-hidden="true" />
      </div>
      <div className="hero-copy">
        <div className="kicker">Kiroween 2026 · Resurrection</div>
        <h1><span>Every agent edit</span><span>needs a minute.</span></h1>
        <p className="lede">In the 1970s, nobody changed a company's mainframe without a signed minute from its change-control board. Minute Book brings that board back to life for Kiro's AI assistant: a person signs off each change to a protected file, and every request goes into a logbook that anyone can check.</p>
        <div className="cta">
          <button className="btn primary" onClick={tryEdit} disabled={busy}>{phase === "cleared" ? "Try another edit" : busy ? "The board is deciding" : "Try to edit something"}</button>
          <a className="btn" href="#board" onClick={(e) => { e.preventDefault(); scrollTo("#board"); }}>See how it works <Arrow /></a>
        </div>
        <p className="fine-print">Each mug on the desk is one real entry from the logbook. Hover over a mug to read it.</p>
      </div>

      <div className="loop" ref={overlay} aria-live="polite">
        <div className="slip" ref={slip} aria-hidden="true">
          <div className="slip-head">PROPOSAL</div>
          <div className="slip-row"><span>tool</span><b>{ex.deny.tool}</b></div>
          <div className="slip-row"><span>path</span><b>{ex.path}</b></div>
          <i /><i style={{ width: "70%" }} /><i style={{ width: "84%" }} />
        </div>
        <div className="stamp" ref={stamp} aria-hidden="true">{stampText}</div>
        <div className="letter" ref={letter} aria-hidden="true"><span className="seal">{ex.clear.id.slice(0, 4)}</span></div>
        <div className="postman" ref={postman} aria-hidden="true" />
        <AnimatePresence>
          {phase === "denied" && (
            <motion.div key="dlg" className="dlg" role="alertdialog" aria-label="Edit denied"
              initial={{ opacity: 0, scale: 0.6, y: 30, rotate: -8 }} animate={{ opacity: 1, scale: 1, y: 0, rotate: -1.5, x: [0, -10, 10, -6, 6, 0] }}
              exit={{ opacity: 0, scale: 0.75, y: 24, rotate: 6, transition: { duration: 0.22 } }}
              transition={{ type: "spring", stiffness: 520, damping: 26, x: { type: "tween", duration: 0.45, delay: 0.1 } }}>
              <div className="bar">What<button className="x" onClick={fine} aria-label="Close">x</button></div>
              <div className="body">
                <div className="dlg-mug" dangerouslySetInnerHTML={{ __html: mugSVG("deny", "#E6C9CF") }} />
                <div>Why this happen<br />becuz no clearance.<small>DENY · {ex.deny.reason} · logbook entry {pad(ex.deny.seq)}</small></div>
              </div>
              <div className="btns"><button className="b98" onClick={fine}>fine</button><button className="b98" onClick={askBoard} autoFocus>ask board</button></div>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {toast && (
            <motion.div key="toast" className="toast" initial={{ opacity: 0, y: 20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}>
              <b>Approved.</b> Clearance <code>{ex.clear.id}</code> allowed one edit to <code>{ex.path}</code> and is now used up.
              <small>This replays real logbook entries {pad(ex.deny.seq)}, {pad(ex.clear.seq)} and {pad(ex.allow.seq)}.</small>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="mug-tip" ref={tip} aria-hidden="true"><b /><span /></div>
      <div className="scroll-cue" aria-hidden="true"><i /></div>
    </header>
  );
}
