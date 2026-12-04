import "./styles.css";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import snap from "./data/snapshot.json";
import { bus, on, setMood, setTamper } from "./lib/bus.js";
import { initScroll } from "./lib/scroll.js";
import { Nav, LINKS } from "./nav/Nav.jsx";
import { Hero } from "./hero/Hero.jsx";

const NEXT = {
  "#board": "How the board works: mandate, minute, clearance, ledger.",
  "#gate": "Poke the gate: try any tool on any path and get the real reason code.",
  "#wall": "The mug wall: every ledger row, verified in your browser.",
  "#case": "The case: logcat-color, dead in 2017, alive on Python 3.12.",
  "#errata": "Errata: what the board cannot do, said plainly.",
};

// Review only (?review in the URL): preview the revived mood and the tamper state.
function ReviewPanel() {
  const [mood, setM] = useState(bus.mood), [tam, setT] = useState(bus.tamper);
  useEffect(() => { const a = on("mood", setM), b = on("tamper", setT); return () => { a(); b(); }; }, []);
  return (
    <div className="review" role="group" aria-label="Review controls">
      <b>review</b>
      <button onClick={() => setMood(mood === "post" ? "night" : "post")}>{mood === "post" ? "Night" : "Revived"}</button>
      <button onClick={() => setTamper(tam ? null : 147)}>{tam ? "Restore chain" : "Tamper"}</button>
    </div>
  );
}

function App() {
  const review = new URLSearchParams(location.search).has("review");
  return (
    <>
      <Nav snap={snap} />
      <main>
        <Hero snap={snap} />
        {LINKS.map(([label, sel]) => (
          <section key={sel} id={sel.slice(1)} className="stub">
            <div className="wrap"><div className="kicker">coming next</div><h2>{label}</h2><p>{NEXT[sel]}</p></div>
          </section>
        ))}
      </main>
      {review && <ReviewPanel />}
    </>
  );
}

document.documentElement.dataset.mood = bus.mood;
initScroll();
createRoot(document.getElementById("app")).render(<App />);
