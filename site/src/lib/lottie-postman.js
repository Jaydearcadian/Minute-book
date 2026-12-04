// A Lottie animation written in code (no After Effects): the post ghost from pin 2,
// bobbing, blinking, blushing, with a heart bubble and four sparkles.
const FR = 60, OP = 180, W = 320, H = 320;

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1]; };
const st = (k) => ({ a: 0, k });
const ease = (n) => ({ i: { x: Array(n).fill(0.42), y: Array(n).fill(1) }, o: { x: Array(n).fill(0.58), y: Array(n).fill(0) } });
const anim = (kfs) => ({ a: 1, k: kfs.map(([t, s], i) => (i < kfs.length - 1 ? { t, s, ...ease(s.length) } : { t, s })) });

const tr = (o = {}) => ({ ty: "tr", p: st(o.p || [0, 0]), a: st([0, 0]), s: st(o.s || [100, 100]), r: st(o.r || 0), o: st(o.o ?? 100), sk: st(0), sa: st(0) });
const group = (items, t) => ({ ty: "gr", it: [...items, tr(t)] });
const fill = (c) => ({ ty: "fl", c: st(hex(c)), o: st(100), r: 1 });
const stroke = (c, w) => ({ ty: "st", c: st(hex(c)), o: st(100), w: st(w), lc: 2, lj: 2 });
const ellipse = (p, s) => ({ ty: "el", d: 1, p: st(p), s: st(s) });
const rect = (p, s, r) => ({ ty: "rc", d: 1, p: st(p), s: st(s), r: st(r) });
const path = (v, c = true) => ({ ty: "sh", d: 1, ks: st({ i: v.map(() => [0, 0]), o: v.map(() => [0, 0]), v, c }) });
const star = (or, ir) => ({ ty: "sr", sy: 1, d: 1, pt: st(4), p: st([0, 0]), r: st(0), ir: st(ir), is: st(0), or: st(or), os: st(0) });

const layer = (ind, nm, shapes, ks = {}) => ({
  ddd: 0, ind, ty: 4, nm, sr: 1, ao: 0, ip: 0, op: OP, st: 0, bm: 0, shapes,
  ks: { o: ks.o || st(100), r: ks.r || st(0), p: ks.p || st([W / 2, H / 2, 0]), a: st([0, 0, 0]), s: ks.s || st([100, 100, 100]) },
});

function ghostOutline() {
  const pts = [];
  for (let i = 0; i <= 24; i++) { const a = Math.PI + (i / 24) * Math.PI; pts.push([60 * Math.cos(a), -28 + 60 * Math.sin(a)]); }
  pts.push([62, 20], [62, 58]);
  for (let i = 0; i <= 36; i++) { const x = 62 - (i / 36) * 124; pts.push([x, 62 + 14 * Math.abs(Math.sin(Math.PI * (x + 62) / 41))]); }
  pts.push([-62, 20]);
  return pts;
}

const COCOA = "#2A1C16";

export function postmanLottie() {
  const bob = anim([[0, [W / 2, 182, 0]], [90, [W / 2, 166, 0]], [180, [W / 2, 182, 0]]]);
  const sway = anim([[0, [-3]], [90, [3]], [180, [-3]]]);
  const ghost = layer(5, "ghost", [
    // eyes blink: scale y keyframes on their own group
    group([ellipse([-20, -26], [13, 19]), fill(COCOA)], {}),
    group([ellipse([20, -26], [13, 19]), fill(COCOA)], {}),
    group([ellipse([-17, -30], [5, 5]), fill("#FFFFFF")], {}),
    group([ellipse([23, -30], [5, 5]), fill("#FFFFFF")], {}),
    group([ellipse([0, -4], [26, 20]), fill(COCOA)], {}),
    group([ellipse([0, 2], [14, 8]), fill("#F58AA6")], {}),
    group([ellipse([-36, -8], [18, 10]), fill("#F6A8B7")], {}),
    group([ellipse([36, -8], [18, 10]), fill("#F6A8B7")], {}),
    // cap
    group([rect([0, -80], [86, 26], 9), stroke(COCOA, 5), fill("#9A6A4C")], { r: -8 }),
    group([rect([0, -72], [88, 10], 2), fill("#F4A23A")], { r: -8 }),
    group([ellipse([0, -64], [128, 18]), stroke(COCOA, 5), fill("#7E553E")], { r: -8 }),
    // satchel strap and bag
    group([path([[-52, 18], [44, 52]], false), stroke("#F4A23A", 9)], {}),
    group([rect([50, 52], [40, 30], 8), stroke(COCOA, 4.5), fill("#9A6A4C")], {}),
    // body
    group([path(ghostOutline()), stroke(COCOA, 6), fill("#FFFDF8")], {}),
  ], { p: bob, r: sway });

  const heart = layer(4, "heart", [
    group([path([[0, 8], [-10, -2], [-10, -8], [-5, -12], [0, -8], [5, -12], [10, -8], [10, -2]]), fill(COCOA)], {}),
    group([path([[-18, 14], [-30, 30], [-8, 18]]), stroke(COCOA, 4), fill("#FFFFFF")], {}),
    group([ellipse([0, 0], [52, 50]), stroke(COCOA, 4), fill("#FFFFFF")], {}),
  ], { p: st([248, 88, 0]), s: anim([[0, [92, 92, 100]], [30, [108, 108, 100]], [60, [96, 96, 100]], [90, [106, 106, 100]], [180, [92, 92, 100]]]) });

  const spark = (ind, x, y, c, delay, size) => layer(ind, "spark" + ind, [group([star(size, size * 0.34), fill(c)], {})], {
    p: st([x, y, 0]),
    s: anim([[delay, [0, 0, 100]], [delay + 25, [100, 100, 100]], [delay + 55, [0, 0, 100]], [Math.min(OP, delay + 120), [0, 0, 100]]]),
    r: anim([[0, [0]], [OP, [90]]]),
  });

  return {
    v: "5.7.4", fr: FR, ip: 0, op: OP, w: W, h: H, nm: "minute-post", ddd: 0, assets: [],
    layers: [
      spark(1, 70, 92, "#FFF7E8", 0, 12),
      spark(2, 268, 196, "#FFF7E8", 40, 10),
      spark(3, 58, 238, "#B49CF0", 80, 9),
      spark(7, 214, 40, "#B49CF0", 110, 8),
      heart,
      ghost,
    ],
  };
}
