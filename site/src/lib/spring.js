// Damped spring, integrated at a fixed 240 Hz substep so it behaves the same at any frame rate.
// Values from the mood board: Slam k900 c34, Snap k420 c30, Drift k120 c11, Eyes k600 c40.
export class Spring {
  constructor(v = 0, k = 170, c = 26) { this.v = v; this.t = v; this.vel = 0; this.k = k; this.c = c; }
  set(t) { this.t = t; return this; }
  snap(v) { this.v = this.t = v; this.vel = 0; return this; }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -this.k * (this.v - this.t) - this.c * this.vel;
      this.vel += a * h;
      this.v += this.vel * h;
    }
    return this.v;
  }
}

export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
