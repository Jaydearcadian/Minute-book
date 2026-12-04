// The nav's ghosts, drawn after pin 1: sheet bodies, void faces, two white eyes.
const INK = "#0E1014";
const SHEET = "var(--sheet)";
const VOID = "#07080B";

// Rides the nav: sits on the top edge above the hovered link, or hangs upside down under the bar.
// 34 x 40, anchor is the bottom centre (17, 40).
export function Rider({ eyes }) {
  return (
    <svg viewBox="0 0 34 40" width="34" height="40">
      <path d="M17 2C8 2 4 9 4 18c0 7-1 12-3 17-.5 1.5.6 3 2.2 2.6l3-1 3 2.4 3-2.2 3 2.6 3-2.6 3 2.2 3-2.4 3 1c1.6.4 2.7-1.1 2.2-2.6-2-5-3-10-3-17C30 9 26 2 17 2Z"
        fill={SHEET} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9 22c-1 5-2 9-3 13M25 22c1 5 2 9 3 13M17 24c0 4 0 8 .3 12" stroke="#8C98AC" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M10.5 12.5c1.6-4 11.4-4 13 0 1.4 4-1 8.6-6.5 8.6s-8-4.6-6.5-8.6Z" fill={VOID} />
      <path d="M14 20.5c.2 2-.6 3.2.1 4 .8.6 1.4-.8 1-4Z" fill={VOID} />
      <g ref={eyes}><ellipse cx="14.6" cy="15.6" rx="1.7" ry="2" fill="#F4F8FB" /><ellipse cx="19.6" cy="15.6" rx="1.7" ry="2" fill="#F4F8FB" /></g>
    </svg>
  );
}

// Grips the top edge of the pill and ducks when the cursor comes close. 46 x 34, anchor bottom centre.
export function Peeker({ flip }) {
  return (
    <svg viewBox="0 0 46 34" width="46" height="34" style={flip ? { transform: "scaleX(-1)" } : null}>
      <path d="M6 34C6 14 14 3 23 3s17 11 17 31Z" fill={SHEET} stroke={INK} strokeWidth="1.8" />
      <path d="M14.5 13c1.8-4 13.2-4 15 0 1.5 4-1 8-7.5 8S13 17 14.5 13Z" fill={VOID} />
      <ellipse cx="19.5" cy="15.5" rx="1.7" ry="2.1" fill="#F4F8FB" /><ellipse cx="25" cy="15.5" rx="1.7" ry="2.1" fill="#F4F8FB" />
      <ellipse cx="9" cy="32" rx="6" ry="3.6" fill={SHEET} stroke={INK} strokeWidth="1.6" />
      <ellipse cx="37" cy="32" rx="6" ry="3.6" fill={SHEET} stroke={INK} strokeWidth="1.6" />
    </svg>
  );
}

// A stitched leg with a tiny sneaker. Hip at (0, 0); the parent rotates it.
function Leg({ legRef, flip }) {
  const s = flip ? -1 : 1;
  return (
    <g ref={legRef} className="leg">
      <path d="M-2.8 -1 L-2.4 13.5 Q0 15.2 2.4 13.5 L2.8 -1 Z" fill={SHEET} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M-1.6 3.2l3.2 2M1.6 3.2l-3.2 2M-1.6 8.4l3.2 2M1.6 8.4l-3.2 2" stroke={INK} strokeWidth=".9" strokeLinecap="round" />
      <g transform={`scale(${s} 1)`}>
        <path d="M-3.6 13.6c0-2.8 3.4-3.6 4.8-2 2 .3 4.2 1 4.6 2.6.2.9-.4 1.6-1.2 1.6h-7.2c-.6 0-1-.5-1-1.2Z" fill="#3A465A" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M-3.6 15.4h9" stroke="#E6EDF2" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    </g>
  );
}

// Sits on the nav and swings its stitched legs. 38 x 50, anchor (the seat) at (19, 30).
export function Sitter({ legL, legR, eyes }) {
  return (
    <svg viewBox="0 0 38 50" width="38" height="50" overflow="visible">
      <g transform="translate(14 28.5)"><Leg legRef={legL} flip /></g>
      <g transform="translate(24 28.5)"><Leg legRef={legR} /></g>
      <path d="M19 3C11 3 7.5 9 7.5 16.5c0 5-1 8.5-2.2 11.4-.6 1.4.4 2.5 1.8 2.2L12 29l4 1.2 3-1.2 3 1.2 4-1.2 5 1.1c1.4.3 2.4-.8 1.8-2.2-1.2-2.9-2.2-6.4-2.2-11.4C30.5 9 27 3 19 3Z"
        fill={SHEET} stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M27.4 8.5c.6 4 .7 9.5.2 14.6" stroke={INK} strokeWidth=".9" strokeDasharray="1.6 1.8" fill="none" strokeLinecap="round" />
      <path d="M26.2 11.2l2.4.6M26 15l2.6.4M26 18.8l2.6.2" stroke={INK} strokeWidth=".8" strokeLinecap="round" />
      <path d="M12.2 12c1.4-3.6 10.2-3.6 11.6 0 1.2 3.6-1 7.6-5.8 7.6s-7-4-5.8-7.6Z" fill={VOID} />
      <g ref={eyes}><ellipse cx="15.8" cy="14.6" rx="1.5" ry="1.8" fill="#F4F8FB" /><ellipse cx="20.2" cy="14.6" rx="1.5" ry="1.8" fill="#F4F8FB" /></g>
    </svg>
  );
}

// Our mark: a squircle page with a ghost hem. Rim turns via CSS.
export function Mark() {
  return <span className="mark" aria-hidden="true"><i /></span>;
}

export function MugIcon({ bad }) {
  return (
    <svg viewBox="0 0 22 20" width="18" height="16" aria-hidden="true">
      <path d="M16 6c4 0 4 8 0 8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M3 3.5h13v10.5c0 2.4-2 3.4-6.5 3.4S3 16.4 3 14Z" fill="currentColor" />
      {bad
        ? <path d="M9.8 3.5 8.6 8l2 2.2-1.6 3.6" fill="none" stroke="var(--chip-bg)" strokeWidth="1.4" strokeLinejoin="round" />
        : <path d="M6.6 9.2q2.9 3.2 5.8 0" fill="none" stroke="var(--chip-bg)" strokeWidth="1.4" strokeLinecap="round" />}
    </svg>
  );
}
