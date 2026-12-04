import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { bus } from "./bus.js";

gsap.registerPlugin(ScrollTrigger);
export let lenis = null;

export function initScroll() {
  if (!bus.reduce) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.95 });
    lenis.on("scroll", (e) => { bus.y = e.scroll; bus.vel = e.velocity; ScrollTrigger.update(); });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const plain = () => { if (!lenis) bus.y = window.scrollY; };
  window.addEventListener("scroll", plain, { passive: true });
  plain();
}

export function scrollTo(sel) {
  if (lenis) lenis.scrollTo(sel, { offset: sel === "#top" ? 0 : -96, duration: 1.3 });
  else document.querySelector(sel)?.scrollIntoView({ block: "start" });
}
