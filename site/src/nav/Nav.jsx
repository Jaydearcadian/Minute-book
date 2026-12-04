import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { bus, on } from "../lib/bus.js";
import { Spring, rng, clamp, lerp } from "../lib/spring.js";
import { scrollTo } from "../lib/scroll.js";
import { Goo, MAX_DRIPS, MAX_DROPS } from "./goo.js";
import { Rider, Peeker, Sitter, Mark, MugIcon } from "./ghosts.jsx";

export const LINKS = [["How it works", "#board"], ["Try it", "#gate"], ["The logbook", "#wall"], ["The revival", "#case"], ["Limits", "#errata"]];
const BAR_H = 78, PILL_H = 58, PILL_TOP = 32, ZONE = 470;

export function Nav({ snap }) {
  const canvas = useRef(), navEl = useRef(), brandEl = useRef(), linksEl = useRef(), rightEl = useRef();
  const linkEls = useRef([]), menuLinks = useRef(), rider = useRef(), riderEyes = useRef();
  const peekL = useRef(), peekR = useRef(), sitter = useRef(), legL = useRef(), legR = useRef(), sitEyes = useRef();
  const hover = useRef(-1), menuOpen = useRef(false);
  const [active, setActive] = useState(-1);
  const [tamper, setTamper] = useState(bus.tamper);
  const [menu, setMenu] = useState(false);
  menuOpen.current = menu;

  useEffect(() => on("tamper", setTamper), []);

  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) setActive(LINKS.findIndex(([, s]) => s === "#" + e.target.id));
    }), { rootMargin: "-40% 0px -55% 0px" });
    LINKS.forEach(([, s]) => { const el = document.querySelector(s); if (el) io.observe(el); });
    const top = document.querySelector("#top"); if (top) io.observe(top);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const goo = Goo.create(canvas.current);
    if (!goo) document.documentElement.classList.add("no-goo");
    const R = rng(7);
    const dock = new Spring(0, 150, 21), flip = new Spring(0, 200, 17);
    const blobX = new Spring(innerWidth / 2, 320, 26), blobR = new Spring(0, 240, 18);
    const riderX = new Spring(innerWidth / 2, 130, 15), riderTilt = new Spring(0, 90, 10);
    const sitX = new Spring(innerWidth * 0.66, 120, 15), sitY = new Spring(70, 170, 13);
    const duckL = new Spring(0, 320, 22), duckR = new Spring(0, 320, 22);
    const menuS = new Spring(0, 150, 16), moodS = new Spring(bus.mood === "post" ? 1 : 0, 60, 15.5), tamS = new Spring(0, 120, 16);
    const swing = new Spring(16, 30, 9);
    let docked = false, wasDocked = false, t = 0, pillW = 720, duckTimers = [0, 0], blink = 2.5;
    let drips = [], drops = [];
    const packDrip = new Float32Array(MAX_DRIPS * 4), packDrop = new Float32Array(MAX_DROPS * 4);

    // drips over the hero copy stay short so the headline reads; the long ones hang to its right
    let copyU = 0.5;
    const lmax = (u) => (innerWidth < 760 || u < copyU ? 10 + R() * 26 : 20 + R() * 70);
    const makeDrips = () => {
      const n = innerWidth < 760 ? 14 : 28;
      const copy = document.querySelector(".hero-copy");
      copyU = copy ? clamp((copy.getBoundingClientRect().right + 10) / innerWidth) : 0.5;
      drips = Array.from({ length: n }, (_, i) => {
        const u = (i + 0.5 + (R() - 0.5) * 0.6) / n;
        return { u, w: 7 + R() * 8, L: R() * 20, Lmax: lmax(u), speed: 6 + R() * 16, mode: "grow", vL: 0, wait: 0, keep: i % 2 === 0 };
      });
    };
    const measure = () => {
      const vis = (el) => el && getComputedStyle(el).display !== "none" ? el.getBoundingClientRect().width : 0;
      const nav = navEl.current; if (!nav) return;
      const gap = parseFloat(getComputedStyle(nav).columnGap) || 12, pad = parseFloat(getComputedStyle(nav).paddingLeft) || 14;
      pillW = Math.min(innerWidth - 20, vis(brandEl.current) + vis(linksEl.current) + vis(rightEl.current) + gap * 2 + pad * 2 + 4);
    };
    makeDrips(); measure(); document.fonts.ready.then(measure);
    const onResize = () => { makeDrips(); measure(); };
    addEventListener("resize", onResize);
    const ro = new ResizeObserver(measure); [brandEl, linksEl, rightEl].forEach((r) => r.current && ro.observe(r.current));
    const tamperOff = on("tamper", (v) => tamS.set(v ? 1 : 0));
    const moodOff = on("mood", (m) => moodS.set(m === "post" ? 1 : 0));
    if (bus.reduce) [dock, flip, blobX, blobR, riderX, sitX, sitY, duckL, duckR, menuS, moodS, tamS].forEach((s) => { s.k = 2000; s.c = 90; });

    const place = (el, x, y, rot = 0, extra = "") => { if (el) el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg)${extra}`; };

    const tick = (_time, deltaMs) => {
      const dt = Math.min(0.05, (deltaMs || 16.7) / 1000); t += dt;
      const vw = innerWidth, mobile = vw < 760, nav = navEl.current; if (!nav) return;
      docked = docked ? bus.y > 24 : bus.y > 70;
      if (docked !== wasDocked) { wasDocked = docked; dock.set(docked ? 1 : 0); flip.set(docked ? 1 : 0); sitY.vel -= 560; }
      const p = clamp(dock.step(dt)), pf = clamp(flip.step(dt), -0.2, 1.2);
      const velN = clamp(Math.abs(bus.vel) / 38);
      const m = menuS.set(menuOpen.current ? 1 : 0).step(dt);

      // geometry: a full-width bar that docks into a floating pill
      const w = lerp(vw, pillW, p), h = lerp(BAR_H, PILL_H, p);
      const x0 = (vw - w) / 2, x1 = x0 + w, top = PILL_TOP * p;
      const menuH = mobile ? LINKS.length * 56 + 36 : 0;
      const y0 = lerp(-60, PILL_TOP, p), y1 = top + h + Math.max(0, m) * menuH;
      const radius = lerp(16, PILL_H / 2, p);
      nav.style.transform = `translate3d(${x0}px, ${top}px, 0)`; nav.style.width = w + "px"; nav.style.height = h + "px";
      if (menuLinks.current) { menuLinks.current.style.transform = `translate3d(${x0}px, ${top + h}px, 0)`; menuLinks.current.style.width = w + "px"; menuLinks.current.style.opacity = clamp((m - 0.35) / 0.65); menuLinks.current.style.pointerEvents = m > 0.6 ? "auto" : "none"; }

      // hover blob hangs under the hovered link
      const hi = hover.current; let hx = (x0 + x1) / 2;
      if (hi >= 0 && linkEls.current[hi]) { const b = linkEls.current[hi].getBoundingClientRect(); hx = b.left + b.width / 2; }
      const bx = blobX.set(hx).step(dt), br = blobR.set(hi >= 0 ? 13 : 0).step(dt);

      // heavy goo: every drip grows, lets a drop go, snaps back and wobbles
      const s0 = x0 + radius * 0.75, s1 = x1 - radius * 0.75;
      let nd = 0;
      for (const d of drips) {
        const vis = d.keep ? 1 : 1 - p;
        if (!bus.reduce) {
          if (d.mode === "wait") { d.wait -= dt; d.L += (3 - d.L) * Math.min(1, dt * 8); if (d.wait <= 0) d.mode = "grow"; }
          else if (d.mode === "grow") {
            d.L += (d.speed + d.L * 0.85) * dt * (1 + velN * 3.2);
            if (vis > 0.35 && d.L >= d.Lmax * (1 + velN * 0.8)) {
              // over the headline most drips snap back without letting go
              if (d.u >= copyU || innerWidth < 760 || R() < 0.22 || p > 0.5) drops.push({ x: s0 + d.u * (s1 - s0), y: y1 + d.L, r: d.w * 0.92, r0: d.w * 0.92, vy: 40 + d.speed * 4 });
              d.mode = "snap"; d.vL = -40;
            }
            if (vis <= 0.35) d.L = Math.min(d.L, 6);
          } else {
            const a = -280 * (d.L - 3) - 13 * d.vL; d.vL += a * dt; d.L += d.vL * dt;
            if (Math.abs(d.L - 3) < 0.7 && Math.abs(d.vL) < 10) { d.mode = "wait"; d.wait = 0.2 + R() * 2.2; d.Lmax = lmax(d.u); d.speed = 6 + R() * 18; }
          }
        } else d.L = d.Lmax * 0.35;
        if (nd < MAX_DRIPS) { packDrip.set([s0 + d.u * (s1 - s0), y1, Math.max(0, d.L) * vis, d.w * lerp(1, 0.85, p)], nd * 4); nd++; }
      }
      const zone = mobile && m > 0.02 ? innerHeight : ZONE;
      for (let i = drops.length - 1; i >= 0; i--) {
        const q = drops[i]; q.vy += 1550 * dt; q.y += q.vy * dt;
        // taper to nothing before the canvas edge, so a drop never gets clipped
        q.r = Math.min(q.r, q.r0 * clamp((zone - 24 - q.y) / 170));
        if (q.r <= 0.4) drops.splice(i, 1);
      }
      while (drops.length > MAX_DROPS) drops.shift();
      drops.forEach((q, i) => packDrop.set([q.x, q.y, Math.max(0, q.r), 1 + Math.min(0.95, q.vy / 850)], i * 4));

      if (goo) {
        goo.resize(vw, zone, Math.min(devicePixelRatio || 1, 1.75));
        goo.render({ bar: [x0, y0, x1, y1], radius, drips: packDrip, nDrip: nd, drops: packDrop, nDrop: drops.length,
          blob: [bx, y1 + 2, br], mood: moodS.step(dt), tamper: tamS.step(dt), time: t });
      }

      // the rider: hangs upside down under the bar, sits on the pill's top edge; follows the hovered link
      const linksB = linksEl.current ? linksEl.current.getBoundingClientRect() : { left: x0, right: x1, width: w };
      const idle = (linksB.left + linksB.right) / 2 + Math.sin(t * 0.45) * Math.min(90, linksB.width * 0.3);
      const rx = riderX.set(hi >= 0 ? hx : idle).step(dt);
      const tilt = riderTilt.set(clamp(riderX.vel * 0.03, -14, 14)).step(dt);
      const bob = Math.sin(t * 2.1) * 1.4;
      const ay = lerp(y1 - 3, top + 2, clamp(pf)) + bob * (pf > 0.5 ? 1 : -1);
      place(rider.current, rx - 17, ay - 40, 180 * (1 - pf) + tilt);
      if (riderEyes.current) {
        const tx = hi >= 0 ? hx : bus.pointer.x, ty = hi >= 0 ? top + h / 2 : bus.pointer.y;
        const dx = clamp((tx - rx) / 140, -1, 1) * 1.8, dy = clamp((ty - ay) / 140, -1, 1) * 1.3;
        riderEyes.current.setAttribute("transform", `translate(${dx * (pf > 0.5 ? 1 : -1)} ${dy * (pf > 0.5 ? 1 : -1)})`);
      }

      // the peekers: grip the pill's top edge, duck when the cursor comes close
      const pk = [[peekL.current, x0 + radius + 26, 0, duckL], [peekR.current, x1 - radius - 30, 1, duckR]];
      for (const [el, px, k, sp] of pk) {
        const near = Math.hypot(bus.pointer.x - px, bus.pointer.y - top) < 120;
        if (near) duckTimers[k] = 0.6; else duckTimers[k] -= dt;
        const dk = sp.set(duckTimers[k] > 0 ? 1 : 0).step(dt);
        const hidden = 1 - clamp((p - 0.6) / 0.4);
        place(el, px - 23, top + 6 + dk * 30 + hidden * 46 - 34, (k ? 6 : -6) * (1 - dk));
        if (el) el.style.opacity = mobile ? 0 : 1;
      }

      // the sitter: on the bar's bottom lip in the gap, or on the pill's top edge; hops between them
      const rightB = rightEl.current ? rightEl.current.getBoundingClientRect() : { left: x1 - 100 };
      const gapX = (linksB.right + rightB.left) / 2;
      const tx = docked ? x0 + w * (mobile ? 0.5 : 0.7) : (mobile ? x0 + w * 0.56 : gapX), ty = docked ? top + 3 : y1 - 3;
      const sx = sitX.set(tx).step(dt), sy = sitY.set(ty).step(dt);
      place(sitter.current, sx - 19, sy - 30, clamp(sitX.vel * 0.02, -10, 10));
      const amp = swing.set(16 + 30 * clamp(velN * 1.6 + (hi >= 0 ? 0.35 : 0) + Math.abs(sitY.vel) / 900)).step(dt);
      const om = 3.3 + velN * 5;
      if (legL.current && !bus.reduce) {
        legL.current.setAttribute("transform", `rotate(${Math.sin(t * om) * amp})`);
        legR.current.setAttribute("transform", `rotate(${Math.sin(t * om + 2.3) * amp})`);
      }
      blink -= dt;
      if (sitEyes.current && riderEyes.current) {
        const s = blink < 0.12 ? 0.12 : 1; if (blink < 0) blink = 2.5 + R() * 4;
        sitEyes.current.setAttribute("transform", `translate(0 ${14.6 * (1 - s)}) scale(1 ${s})`);
      }
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); removeEventListener("resize", onResize); ro.disconnect(); tamperOff(); moodOff(); };
  }, []);

  const go = (sel) => (e) => { e.preventDefault(); setMenu(false); scrollTo(sel); };
  const c = snap.counts;
  return (
    <>
      <div className="peeker" ref={peekL} aria-hidden="true"><Peeker /></div>
      <div className="peeker" ref={peekR} aria-hidden="true"><Peeker flip /></div>
      <canvas className="goo" ref={canvas} aria-hidden="true" />
      <nav className="nav" ref={navEl} aria-label="Sections" onPointerLeave={() => (hover.current = -1)}>
        <a className="brand" ref={brandEl} href="#top" onClick={go("#top")}><Mark />Minute Book</a>
        <div className="links" ref={linksEl}>
          {LINKS.map(([label, sel], i) => (
            <a key={sel} href={sel} ref={(el) => (linkEls.current[i] = el)} className={active === i ? "on" : ""} aria-current={active === i ? "location" : undefined}
              onPointerEnter={() => (hover.current = i)} onFocus={() => (hover.current = i)} onBlur={() => (hover.current = -1)} onClick={go(sel)}>{label}</a>
          ))}
        </div>
        <div className="right" ref={rightEl}>
          <a className={"chip" + (tamper ? " bad" : "")} href="#check" onClick={go("#check")}
            title={`Every decision in the logbook re-checked when this page was built. Latest entry #${snap.head.seq}, hash ${snap.head.sha256.slice(0, 16)}…`}>
            <MugIcon bad={!!tamper} />
            <span>{tamper ? <>logbook broken <b>· entry {tamper}</b></> : <>{snap.replay_ok ? "logbook OK" : "logbook FAILED"} <b>· {c.decisions} decisions</b></>}</span>
          </a>
          <button className="menu-btn" aria-expanded={menu} aria-controls="goo-menu" onClick={() => setMenu((v) => !v)}>{menu ? "close" : "menu"}</button>
        </div>
      </nav>
      <div className="goo-menu" id="goo-menu" ref={menuLinks} hidden={false} aria-hidden={!menu}>
        {LINKS.map(([label, sel]) => <a key={sel} href={sel} tabIndex={menu ? 0 : -1} onClick={go(sel)}>{label}</a>)}
      </div>
      <div className="rider" ref={rider} aria-hidden="true"><Rider eyes={riderEyes} /></div>
      <div className="sitter" ref={sitter} aria-hidden="true"><Sitter legL={legL} legR={legR} eyes={sitEyes} /></div>
    </>
  );
}
