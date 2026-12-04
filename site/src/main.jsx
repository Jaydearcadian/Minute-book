import "./ds/tokens.css";
import "./styles.css";
import "./ds/components.css";
import "./sections/sections.css";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import snap from "./data/snapshot.json";
import parity from "./data/parity.json";
import { bus, on, setMood, setTamper } from "./lib/bus.js";
import { initScroll } from "./lib/scroll.js";
import { Nav } from "./nav/Nav.jsx";
import { Hero } from "./hero/Hero.jsx";
import { Board } from "./sections/Board.jsx";
import { Gate } from "./sections/Gate.jsx";
import { Wall } from "./sections/Wall.jsx";
import { Case } from "./sections/Case.jsx";
import { Errata } from "./sections/Errata.jsx";
import { Exhibits } from "./sections/Exhibits.jsx";
import { Footer } from "./sections/Footer.jsx";
import { Specimens } from "./ds/Specimens.jsx";

snap.parity = parity;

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

// Type "sudo" anywhere: the board does not recognise it.
function useSudo() {
  const [say, setSay] = useState(false);
  useEffect(() => {
    let buf = "";
    const k = (e) => {
      if (e.target.closest && e.target.closest("input, textarea")) return;
      buf = (buf + e.key).slice(-4);
      if (buf === "sudo") { setSay(true); setTimeout(() => setSay(false), 2600); }
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, []);
  return say;
}

function App() {
  const q = new URLSearchParams(location.search);
  const sudo = useSudo();
  if (q.has("ds")) return <><Nav snap={snap} /><Specimens /><Footer snap={snap} /></>;
  return (
    <>
      <a className="skip" href="#board">Skip to the content</a>
      <Nav snap={snap} />
      <main>
        <Hero snap={snap} />
        <Board snap={snap} />
        <Gate snap={snap} />
        <Wall snap={snap} />
        <Case snap={snap} />
        <Errata snap={snap} />
        <Exhibits />
      </main>
      <Footer snap={snap} />
      {sudo && <div className="sudo" role="status">sudo is not a recognised authority of this board.</div>}
      {q.has("review") && <ReviewPanel />}
    </>
  );
}

document.documentElement.dataset.mood = bus.mood;
initScroll();
createRoot(document.getElementById("app")).render(<App />);
