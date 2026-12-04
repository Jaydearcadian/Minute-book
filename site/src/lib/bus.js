// Shared state for everything that moves. Written by scroll and UI, read by the render loops.
export const bus = {
  y: 0,
  vel: 0,
  mood: "night",
  tamper: null,
  reduce: typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  pointer: { x: -9999, y: -9999 },
  scene: { squint: 0, drops: [], tip: null, overlay: null },
};

export function emit(type, detail) {
  window.dispatchEvent(new CustomEvent("mb:" + type, { detail }));
}
export function on(type, fn) {
  const h = (e) => fn(e.detail);
  window.addEventListener("mb:" + type, h);
  return () => window.removeEventListener("mb:" + type, h);
}
export function setMood(m) {
  bus.mood = m;
  document.documentElement.dataset.mood = m;
  emit("mood", m);
}
export function setTamper(t) {
  bus.tamper = t;
  emit("tamper", t);
}

if (typeof window !== "undefined") {
  window.addEventListener("pointermove", (e) => { bus.pointer.x = e.clientX; bus.pointer.y = e.clientY; }, { passive: true });
}
