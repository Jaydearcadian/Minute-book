// Shared components of the Minute Book design system. Specimens live on the ?ds page.
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { animate, spring } from "animejs";
import gsap from "gsap";
import { bus } from "../lib/bus.js";
import { mugSVG } from "../lib/faces.js";

export const pad = (n) => "#" + String(n).padStart(4, "0");

// ---------- SectionHead: numbered kicker, display title, lede ----------
export function SectionHead({ n, kicker, title, children, id }) {
  return (
    <div className="sh">
      <div className="kicker"><span className="sh-n">{String(n).padStart(2, "0")}</span>{kicker}</div>
      <h2 id={id}>{title}</h2>
      {children && <p className="sh-lede">{children}</p>}
    </div>
  );
}

// ---------- Stamp: rubber stamp with worn ink. tone: deny | allow | frozen | void ----------
export const STAMP_TONE = { deny: "var(--rose)", allow: "var(--ecto)", frozen: "var(--ice)", void: "var(--hex)", operator: "var(--pumpkin)" };
export function Stamp({ text, tone = "deny", stampRef, className = "", style }) {
  return <div ref={stampRef} className={"stamp-ds " + className} style={{ color: STAMP_TONE[tone], ...style }} aria-hidden="true">{text}</div>;
}
// slam: scale down from 2.6x on the Slam spring, one jolt of the surface it lands on
export function slam(el, { shake, rot = -8 } = {}) {
  if (!el) return;
  if (bus.reduce) { el.style.opacity = 1; el.style.transform = `rotate(${rot}deg)`; return; }
  animate(el, { opacity: [0, 1], scale: [2.6, 1], rotate: [rot * 2.6, rot], ease: spring({ stiffness: 360, damping: 15 }) });
  if (shake) gsap.fromTo(shake, { x: -7, y: 3 }, { x: 0, y: 0, duration: 0.45, ease: "elastic.out(1, 0.3)" });
}

// ---------- RetroDialog: 90s chrome, clerk line on top, exact code underneath ----------
export function RetroDialog({ title = "What", tone = "deny", mug = "deny", line, code, buttons = [], onClose, className = "" }) {
  const box = useRef();
  useEffect(() => {
    const el = box.current; if (!el) return;
    const prev = document.activeElement;
    const focusables = () => [...el.querySelectorAll("button")];
    (focusables().find((b) => b.dataset.primary) || focusables()[0])?.focus({ preventScroll: true });
    const key = (e) => {
      if (e.key === "Escape") { e.preventDefault(); onClose && onClose(); }
      if (e.key === "Tab") {
        const f = focusables(); if (!f.length) return;
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    };
    el.addEventListener("keydown", key);
    return () => { el.removeEventListener("keydown", key); prev && prev.focus && prev.focus({ preventScroll: true }); };
  }, []);
  return (
    <motion.div ref={box} className={"dlg dlg-" + tone + " " + className} role="alertdialog" aria-modal="false" aria-label={title + ": " + (code || "")}
      initial={{ opacity: 0, scale: 0.6, y: 30, rotate: -8 }} animate={{ opacity: 1, scale: 1, y: 0, rotate: -1.5, x: tone === "deny" ? [0, -10, 10, -6, 6, 0] : 0 }}
      exit={{ opacity: 0, scale: 0.75, y: 24, rotate: 6, transition: { duration: 0.22 } }}
      transition={{ type: "spring", stiffness: 520, damping: 26, x: { type: "tween", duration: 0.45, delay: 0.1 } }}>
      <div className="bar">{title}<button className="x" onClick={onClose} aria-label="Close">x</button></div>
      <div className="body">
        <div className="dlg-mug" dangerouslySetInnerHTML={{ __html: mugSVG(mug, tone === "deny" ? "#E6C9CF" : "#CFD8C9") }} />
        <div>{line}<small>{code}</small></div>
      </div>
      {!!buttons.length && <div className="btns">{buttons.map((b) => <button key={b.label} className="b98" data-primary={b.primary ? 1 : undefined} onClick={b.onClick}>{b.label}</button>)}</div>}
    </motion.div>
  );
}

// ---------- Hash: 8 characters shown, 64 on hover, click copies ----------
export function Hash({ value, n = 8, label }) {
  const [done, setDone] = useState(false);
  if (!value) return <span className="hash none">none</span>;
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); } catch { /* clipboard blocked: the title still shows it */ }
    setDone(true); setTimeout(() => setDone(false), 1100);
  };
  return (
    <button type="button" className={"hash" + (done ? " done" : "")} title={value} onClick={copy} aria-label={(label || "hash") + " " + value + ", copy"}>
      <span>{value.slice(0, n)}</span><i aria-hidden="true">{done ? "copied" : "copy"}</i>
    </button>
  );
}

// ---------- Check: a paper form box; the tick draws itself ----------
export function Check({ checked, onChange, children, disabled }) {
  return (
    <label className={"check" + (disabled ? " off" : "")}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="3" /><path d="M6 12.5l4 4 8.5-10" /></svg>
      <span>{children}</span>
    </label>
  );
}

// ---------- Segmented: one choice from a few, the pill slides with Motion's layout ----------
export function Segmented({ value, options, onChange, label, id }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={value === o} className={value === o ? "on" : ""} onClick={() => onChange(o)}>
          {value === o && <motion.i layoutId={"seg-" + id} className="seg-pill" transition={{ type: "spring", stiffness: 420, damping: 30 }} />}
          <span>{o}</span>
        </button>
      ))}
    </div>
  );
}

// ---------- Terminal: real captured output in a plain window ----------
export function Terminal({ title, tone, children, foot }) {
  return (
    <div className={"term term-" + (tone || "night")}>
      <div className="term-bar"><i /><i /><i /><span>{title}</span></div>
      <pre className="term-body">{children}</pre>
      {foot && <div className="term-foot">{foot}</div>}
    </div>
  );
}

// ---------- Slip: taped paper note (errata, steps) ----------
export function Slip({ tilt = 0, tape = true, children, className = "", as: As = "div", ...rest }) {
  return <As className={"slip-ds " + className} style={{ "--tilt": tilt + "deg" }} {...rest}>{tape && <i className="tape" aria-hidden="true" />}{children}</As>;
}

// ---------- Mug (DOM): same faces as the 3D mugs ----------
export function Mug({ kind, ceramic = "#DDE3EA", size = 44 }) {
  return <span className="mug-ds" style={{ width: size }} dangerouslySetInnerHTML={{ __html: mugSVG(kind, ceramic) }} />;
}

// Reveal: children rise in when they scroll into view (once). GSAP, skipped under reduced motion.
export function useReveal(ref, sel = "[data-rise]") {
  useEffect(() => {
    const root = ref.current; if (!root || bus.reduce) return;
    const els = root.querySelectorAll(sel);
    gsap.set(els, { y: 34, opacity: 0, rotate: (i) => (i % 2 ? 1.2 : -1.2) });
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      gsap.to(e.target, { y: 0, opacity: 1, rotate: 0, duration: 0.9, ease: "elastic.out(1, 0.75)", delay: (Number(e.target.dataset.rise) || 0) * 0.08 });
    }), { rootMargin: "0px 0px -12% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}
