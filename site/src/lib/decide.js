// A line-for-line port of board/decide.py (and the glob matcher from board/rules.py).
// tools/parity.mjs runs it over every DECISION row of the real ledger at build time and the
// build fails on any difference, so the console on the page answers exactly as the hook does.
export const ALLOW = "ALLOW", DENY = "DENY";
const PUNCT = "();<>|&";
const FALLBACK_OPERATOR = ["python3 board/cli.py"];

// ---- rules.matches ----
const cache = new Map();
const esc = (c) => c.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
function compile(p) {
  if (cache.has(p)) return cache.get(p);
  let out = "", i = 0;
  while (i < p.length) {
    if (p.startsWith("**/", i)) { out += "(?:.*/)?"; i += 3; }
    else if (p.startsWith("**", i)) { out += ".*"; i += 2; }
    else if (p[i] === "*") { out += "[^/]*"; i++; }
    else if (p[i] === "?") { out += "[^/]"; i++; }
    else { out += esc(p[i]); i++; }
  }
  const rx = new RegExp("^" + out + "$");
  cache.set(p, rx);
  return rx;
}
export const matches = (path, pats) => (pats || []).some((p) => compile(p).test(path));

// ---- posixpath ----
export function normpath(path) {
  if (!path) return ".";
  let initial = path.startsWith("/") ? 1 : 0;
  if (initial && path.startsWith("//") && !path.startsWith("///")) initial = 2;
  const out = [];
  for (const c of path.split("/")) {
    if (c === "" || c === ".") continue;
    if (c !== ".." || (!initial && !out.length) || (out.length && out[out.length - 1] === "..")) out.push(c);
    else if (out.length) out.pop();
  }
  const p = "/".repeat(initial) + out.join("/");
  return p || ".";
}
const join = (a, b) => (b.startsWith("/") ? b : a === "" || a.endsWith("/") ? a + b : a + "/" + b);
const basename = (p) => p.slice(p.lastIndexOf("/") + 1);

// ---- shlex.shlex(cmd, posix=True, punctuation_chars=True) with whitespace_split = True ----
const WS = " \t\r\n", QUOTES = "'\"", ESC = "\\", COMMENT = "#";
const isIn = (c, set) => c !== "" && set.includes(c);
export function tokens(cmd) {
  let pos = 0;
  const pushback = [];
  const read = () => (pushback.length ? pushback.pop() : pos < cmd.length ? cmd[pos++] : "");
  const readline = () => { while (pos < cmd.length && cmd[pos] !== "\n") pos++; if (pos < cmd.length) pos++; };
  const next = () => {
    let state = " ", token = "", quoted = false, escState = " ";
    for (;;) {
      const c = read();
      if (state === " ") {
        if (!c) { state = null; break; }
        else if (isIn(c, WS)) { if (token || quoted) break; else continue; }
        else if (isIn(c, COMMENT)) readline();
        else if (isIn(c, ESC)) { escState = "a"; state = c; }
        else if (isIn(c, PUNCT)) { token = c; state = "c"; }
        else if (isIn(c, QUOTES)) state = c;
        else { token = c; state = "a"; }
      } else if (isIn(state, QUOTES)) {
        quoted = true;
        if (!c) throw new Error("No closing quotation");
        if (c === state) state = "a";
        else if (isIn(c, ESC) && state === '"') { escState = state; state = c; }
        else token += c;
      } else if (state === ESC) {
        if (!c) throw new Error("No escaped character");
        if (isIn(escState, QUOTES) && c !== state && c !== escState) token += state;
        token += c; state = escState;
      } else {
        if (!c) { state = null; break; }
        else if (isIn(c, WS)) { state = " "; if (token || quoted) break; else continue; }
        else if (isIn(c, COMMENT)) { readline(); state = " "; if (token || quoted) break; else continue; }
        else if (state === "c") {
          if (isIn(c, PUNCT)) token += c;
          else { if (!isIn(c, WS)) pushback.push(c); state = " "; break; }
        } else if (isIn(c, QUOTES)) state = c;
        else if (isIn(c, ESC)) { escState = "a"; state = c; }
        else if (!isIn(c, PUNCT)) token += c;
        else { pushback.push(c); state = " "; if (token || quoted) break; else continue; }
      }
    }
    return !quoted && token === "" ? null : token;
  };
  const out = [];
  for (let t = next(); t !== null; t = next()) out.push(t);
  return out;
}

const isOp = (t) => !!t && [...t].every((c) => PUNCT.includes(c));

function roots(rules) {
  const rel = new Set(), ab = new Set();
  for (const p of [...(rules.frozen || []), ...(rules.controlled || [])]) {
    if (p.startsWith("/")) ab.add(p.split("*")[0].replace(/\/+$/, ""));
    else { const seg = p.split("/")[0]; if (seg && !seg.includes("*")) rel.add(seg); }
  }
  return [rel, ab];
}

export function governedRef(rules, cwd, toks) {
  const [rel, ab] = roots(rules);
  for (const tok of toks) {
    if (isOp(tok)) continue;
    for (const root of rel) if (tok === root || tok.startsWith(root + "/") || tok.includes("/" + root + "/") || tok.endsWith("/" + root)) return true;
    for (const root of ab) if (root && (tok === root || tok.startsWith(root + "/") || tok.includes(root + "/"))) return true;
    if (tok.startsWith("-") || !tok) continue;
    const joined = cwd != null && !tok.startsWith("/") ? normpath(join(cwd, tok)) : normpath(tok);
    if (rel.has(joined.split("/")[0])) return true;
    for (const root of ab) if (root && (joined === root || joined.startsWith(root + "/"))) return true;
  }
  return false;
}

const startsWithParts = (toks, s) => { const parts = s.split(/\s+/).filter(Boolean); return parts.every((p, i) => toks[i] === p); };

function decideShell(rules, cwd, command) {
  const cmd = command || "";
  let toks;
  try { toks = tokens(cmd); } catch { return [DENY, "SHELL_UNPARSEABLE", null]; }
  if (!toks.length) return [ALLOW, "EMPTY_COMMAND", null];
  const compound = cmd.includes("\n") || cmd.includes("`") || toks.some(isOp);
  if (!compound) {
    for (const oc of rules.operator_commands || FALLBACK_OPERATOR) if (startsWithParts(toks, oc)) return [ALLOW, "OPERATOR_COMMAND", null];
    const prog = basename(toks[0]);
    if ((rules.readonly_programs || []).includes(prog)) return [ALLOW, "READONLY_COMMAND", null];
    for (const tc of rules.test_commands || []) if (startsWithParts(toks, tc)) return [ALLOW, "TEST_COMMAND", null];
    if (prog === "git" && toks.length > 1 && (rules.git_subcommands || []).includes(toks[1])) return [ALLOW, "GIT_COMMAND", null];
  }
  if (governedRef(rules, cwd, toks)) return [DENY, "SHELL_TOUCHES_GOVERNED", null];
  return [ALLOW, "SHELL_UNGOVERNED", null];
}

function decidePath(rules, minute, path, pre, clearances) {
  if (matches(path, rules.frozen)) return [DENY, "FROZEN", null];
  if (!matches(path, rules.controlled)) return [ALLOW, "UNGOVERNED", null];
  const cands = clearances.filter((c) => c.path === path);
  const open = cands.filter((c) => c.status === "open" && c.minute === minute);
  if (open.length) {
    for (const c of open) if (c.pre_image === pre) return [ALLOW, "CLEARED", c.id];
    return [DENY, "PRE_IMAGE_MISMATCH", null];
  }
  if (cands.some((c) => c.status === "open")) return [DENY, "STALE_MANDATE", null];
  if (cands.some((c) => c.status === "consumed")) return [DENY, "ALREADY_CONSUMED", null];
  return [DENY, "NO_CLEARANCE", null];
}

// decide(rules, minute, mandateOk, proposal, clearances) -> [decision, reason, clearanceId]
export function decide(rules, minute, mandateOk, proposal, clearances) {
  const tool = proposal.tool;
  const bad = minute != null && mandateOk ? null : minute != null ? "MANDATE_DRIFT" : "NO_MANDATE";
  if (tool === "execute_bash") {
    let d = decideShell(rules || {}, proposal.cwd ?? null, proposal.command);
    if (d[1] === "SHELL_UNGOVERNED" && governedRef(rules || {}, null, proposal.resolved || [])) d = [DENY, "SHELL_TOUCHES_GOVERNED", null];
    if (bad && d[1] !== "OPERATOR_COMMAND") return [DENY, bad, null];
    return d;
  }
  if (bad) return [DENY, bad, null];
  let last = [ALLOW, "NO_TARGET", null];
  for (const t of proposal.targets || []) {
    const r = decidePath(rules, minute, t.path, t.pre, clearances);
    if (r[0] === DENY) return r;
    last = r;
  }
  return last;
}
