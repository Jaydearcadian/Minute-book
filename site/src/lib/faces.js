// Spooky joker faces for the mugs. One face per ledger row type.
// Drawn twice from the same design: as a canvas (3D mug decals) and as SVG (the mug wall).
export const KINDS = {
  allow:    { label: "ALLOW",     accent: "#B8FF3C" },
  deny:     { label: "DENY",      accent: "#FF2D75" },
  violation:{ label: "VIOLATION", accent: "#A35CFF" },
  operator: { label: "OPERATOR",  accent: "#F4A23A" },
  quiet:    { label: "QUIET",     accent: "#6D86A8" },
};
export const CERAMICS = ["#ECE8DF", "#C9D3DD", "#E6C9CF", "#CFD8C9", "#EFD9B8", "#A9B8C8", "#D6D0E6", "#DDE3EA"];
const INK = "#141519";

function diamond(ctx, x, y, s, c) {
  ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * .7, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * .7, y); ctx.closePath();
  ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
}

// 256 x 256 transparent canvas, face centred
export function faceCanvas(kind) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"); const a = KINDS[kind].accent;
  g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 9;
  const arc = (x, y, r, s, e) => { g.beginPath(); g.arc(x, y, r, s, e); g.stroke(); };
  if (kind === "allow") {
    arc(92, 104, 20, Math.PI * 1.1, Math.PI * 1.9); arc(164, 104, 20, Math.PI * 1.1, Math.PI * 1.9);
    diamond(g, 92, 128, 11, a); diamond(g, 164, 128, 11, a);
    g.beginPath(); g.moveTo(52, 150); g.quadraticCurveTo(128, 236, 204, 150); g.quadraticCurveTo(128, 190, 52, 150); g.fill();
    g.strokeStyle = "#F4F1EA"; g.lineWidth = 5;
    for (const x of [88, 108, 128, 148, 168]) { g.beginPath(); g.moveTo(x, 166); g.lineTo(x, 180); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = 7; arc(46, 146, 10, Math.PI * .1, Math.PI * .9); arc(210, 146, 10, Math.PI * .1, Math.PI * .9);
  } else if (kind === "deny") {
    g.beginPath(); g.moveTo(66, 86); g.lineTo(108, 100); g.moveTo(190, 86); g.lineTo(148, 100); g.stroke();
    g.beginPath(); g.arc(94, 116, 11, 0, 7); g.arc(162, 116, 11, 0, 7); g.fill();
    diamond(g, 94, 142, 11, a); diamond(g, 162, 142, 11, a);
    g.beginPath(); g.moveTo(66, 206); g.quadraticCurveTo(128, 150, 190, 206); g.quadraticCurveTo(128, 182, 66, 206); g.fill();
  } else if (kind === "violation") {
    for (const x of [94, 162]) { g.beginPath(); g.moveTo(x - 14, 100); g.lineTo(x + 14, 128); g.moveTo(x + 14, 100); g.lineTo(x - 14, 128); g.stroke(); }
    g.beginPath(); g.moveTo(70, 176);
    for (let i = 0; i < 6; i++) g.quadraticCurveTo(80 + i * 20, i % 2 ? 160 : 192, 90 + i * 20, 176);
    g.stroke();
    g.shadowColor = a; g.shadowBlur = 18; g.strokeStyle = a; g.lineWidth = 7;
    g.beginPath(); g.moveTo(132, 0); g.lineTo(118, 60); g.lineTo(140, 110); g.lineTo(120, 170); g.lineTo(138, 256); g.stroke(); g.shadowBlur = 0;
  } else if (kind === "operator") {
    arc(92, 112, 18, Math.PI * 1.1, Math.PI * 1.9);
    g.beginPath(); g.arc(164, 112, 11, 0, 7); g.fill();
    g.strokeStyle = a; g.lineWidth = 7; g.beginPath(); g.arc(164, 112, 26, 0, 7); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(186, 128); g.quadraticCurveTo(204, 170, 196, 220); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(80, 172); g.quadraticCurveTo(124, 200, 172, 166); g.stroke();
  } else {
    arc(94, 112, 18, Math.PI * .15, Math.PI * .85); arc(162, 112, 18, Math.PI * .15, Math.PI * .85);
    g.beginPath(); g.ellipse(128, 172, 12, 9, 0, 0, 7); g.fill();
    g.fillStyle = a; g.font = "800 34px 'Bricolage Grotesque', sans-serif"; g.fillText("z", 194, 82); g.font = "800 24px 'Bricolage Grotesque', sans-serif"; g.fillText("z", 214, 58);
  }
  return c;
}

// small SVG mug with the same face, for the DOM
export function mugSVG(kind, ceramic) {
  const a = KINDS[kind].accent;
  const face = {
    allow: `<path d="M21 31q3-4 6 0M35 31q3-4 6 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M24 35l2 3-2 3-2-3zM38 35l2 3-2 3-2-3z" fill="${a}" stroke="${INK}" stroke-width=".9"/><path d="M15 41Q31 57 47 41Q31 49 15 41Z" fill="${INK}"/>`,
    deny: `<path d="M19 27l8 3M43 27l-8 3" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><circle cx="24" cy="33" r="2.6" fill="${INK}"/><circle cx="38" cy="33" r="2.6" fill="${INK}"/><path d="M24 37l2 3-2 3-2-3zM38 37l2 3-2 3-2-3z" fill="${a}" stroke="${INK}" stroke-width=".9"/><path d="M15 53Q31 39 47 53Q31 47 15 53Z" fill="${INK}"/>`,
    violation: `<path d="M21 29l6 6M27 29l-6 6M35 29l6 6M41 29l-6 6" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M17 44q4-3 8 0q4 3 8 0q4-3 8 0q3 2 5 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M34 9L30 22L37 30L31 41L36 50L33 62" fill="none" stroke="${a}" stroke-width="2.6"/>`,
    operator: `<path d="M20 32q3-4 7 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><circle cx="38" cy="32" r="2.8" fill="${INK}"/><circle cx="38" cy="32" r="6" fill="none" stroke="${a}" stroke-width="2"/><path d="M19 43Q30 51 43 42" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`,
    quiet: `<path d="M20 33q3 3 7 0M35 33q3 3 7 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="31" cy="45" rx="3.4" ry="2.6" fill="${INK}"/>`,
  }[kind];
  return `<svg viewBox="0 0 72 66" aria-hidden="true"><path d="M54 20C68 20 68 46 54 46" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M54 20C68 20 68 46 54 46" fill="none" stroke="${ceramic}" stroke-width="5" stroke-linecap="round"/><path d="M8 10L8 52C8 60 15 63 31 63C47 63 54 60 54 52L54 10Z" fill="${ceramic}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="31" cy="10" rx="23" ry="6.2" fill="${ceramic}" stroke="${INK}" stroke-width="2.4"/><ellipse cx="31" cy="11" rx="18.5" ry="4.2" fill="#3A2418"/>${face}</svg>`;
}
