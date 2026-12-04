import { useRef } from "react";
import { SectionHead, useReveal } from "../ds/ui.jsx";

const REPO = "https://github.com/Jaydearcadian/Minute-book";
const EX = [
  ["Spec", ".kiro/specs/revival/", "The plan for the revival: requirements, design and tasks. requirements.md also holds the mandate block, the list of protected files that the gate reads.", "/tree/main/.kiro/specs/revival"],
  ["Steering", ".kiro/steering/", "Standing instructions for the assistant. product.md explains the project and tells it to ask for clearances. limits.md makes it state the gate's limits plainly. design-system.md keeps this page consistent.", "/tree/main/.kiro/steering"],
  ["Hooks", ".kiro/hooks/", "Programs Kiro runs around each assistant action. board-gate.json runs before every file edit and shell command, and blocks the action when the rules say no. board-drift.json runs after each action and records any file that changed without a clearance.", "/tree/main/.kiro/hooks"],
];
const SURPRISES = [
  "A hook that exits with code 1 does not block the action. Only exit code 2 does, so the gate's wrapper turns every failure into 2.",
  "Kiro did not enforce hook timeouts in our environment, so a slow gate holds up the assistant.",
  "A new hook starts working the moment it is saved, even for the assistant that is writing it. That is how the first two violations got into the logbook.",
  "While building this page, the gate kept refusing the assistant's own shell commands that mentioned protected folders. Those refusals are in the logbook too.",
];

export function Exhibits() {
  const root = useRef();
  useReveal(root);
  return (
    <section className="sec exhibits" id="exhibits" ref={root} aria-labelledby="ex-h">
      <div className="wrap">
        <SectionHead n={7} kicker="How we used Kiro" title="Spec, steering and hooks." id="ex-h">
          Steering tells the assistant what to do. Hooks decide what it is allowed to do. The spec holds the rules that both follow.
        </SectionHead>
        <div className="ex-grid">
          {EX.map(([h, path, p, href], i) => (
            <a className="ex" key={h} href={REPO + href} target="_blank" rel="noreferrer" data-rise={i}>
              <span className="ex-path">{path}</span><h3>{h}</h3><p>{p}</p><span className="ex-go">open on GitHub</span>
            </a>
          ))}
        </div>
        <div className="hook-snip" data-rise="1">
          <div className="kicker">.kiro/hooks/board-gate.json, abridged</div>
          <pre>{`{
  "name": "Board gate",
  "trigger": "PreToolUse",
  "matcher": "^(fs_write|fs_append|str_replace|delete_file|execute_bash|createHook)$",
  "action": {
    "type": "command",
    "command": "python3 \"$R/board/gate.py\"; rc=$?; if [ \"$rc\" -ne 0 ]; then … exit 2; fi; exit 0"
  }
}`}</pre>
        </div>
        <div className="surprises" data-rise="2">
          <h3>What surprised us</h3>
          <ol>{SURPRISES.map((s) => <li key={s}>{s}</li>)}</ol>
        </div>
      </div>
    </section>
  );
}
