import { useRef } from "react";
import { SectionHead, useReveal } from "../ds/ui.jsx";

const REPO = "https://github.com/Jaydearcadian/Minute-book";
const EX = [
  ["Spec", ".kiro/specs/revival/", "requirements.md carries the fenced mandate block, the only source of rules. design.md and tasks.md planned the revival, one cleared edit at a time.", "/tree/main/.kiro/specs/revival"],
  ["Steering", ".kiro/steering/", "product.md says what we build and that steering cannot grant permission. limits.md makes the agent state the gate's limits plainly. design-system.md keeps this page consistent.", "/tree/main/.kiro/steering"],
  ["Hooks", ".kiro/hooks/", "board-gate.json is a PreToolUse hook on every file and shell tool: it asks decide() and exits 2 to block. board-drift.json is a PostToolUse hook that records anything that changed without a clearance.", "/tree/main/.kiro/hooks"],
];
const SURPRISES = [
  "A hook that exits 1 does not block. Only exit 2 does, so the gate's wrapper maps every failure to 2.",
  "Hook timeouts were not enforced in our environment. A slow gate stalls the agent.",
  "A new hook is live immediately, including for the agent that is writing it. Creating the hook files is how the first two violations got into the ledger.",
  "The gate kept refusing the agent's own compound shell commands while it built this page. Those refusals are in the ledger too.",
];

export function Exhibits() {
  const root = useRef();
  useReveal(root);
  return (
    <section className="sec exhibits" id="exhibits" ref={root} aria-labelledby="ex-h">
      <div className="wrap">
        <SectionHead n={7} kicker="Exhibits · how Kiro was used" title="Spec, steering, hooks." id="ex-h">
          Steering changes intent. Hooks bound authority. The spec holds the rules both of them answer to.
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
