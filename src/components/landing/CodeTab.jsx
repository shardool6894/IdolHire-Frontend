import { useEffect, useRef, useState } from "react";
import { CODE, FILE, TELEMETRY, TESTS } from "./sandboxData.js";

// Muted syntax colours: comments, strings, keywords and built-in types. Everything else is plain text.
const TOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*")|\b(export|class|private|constructor|const|return|if|throw|new)\b|\b(number|string|boolean|Map|Date|Error)\b/g;

function highlight(line) {
  const out = [];
  let last = 0;
  for (const m of line.matchAll(TOKEN)) {
    if (m.index > last) out.push(<span key={last} className="tok-fg">{line.slice(last, m.index)}</span>);
    const tone = m[1] ? "tok-com" : m[2] ? "tok-str" : m[3] ? "tok-kw" : "tok-ty";
    out.push(<span key={m.index} className={tone}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push(<span key={last} className="tok-fg">{line.slice(last)}</span>);
  return out;
}

const WAIT_MS = 500; // the "running" state
const STEP_MS = 110; // gap between cases turning green

export default function CodeTab() {
  const [phase, setPhase] = useState("idle"); // idle | running | marking
  const [passed, setPassed] = useState(0);
  const timers = useRef(new Set());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  function later(ms, fn) {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }

  // Clicking again throws the old result away and starts over.
  function run() {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    setPassed(0);
    setPhase("running");
    later(WAIT_MS, () => {
      setPhase("marking");
      TESTS.forEach((_, i) => later(i * STEP_MS, () => setPassed(i + 1)));
    });
  }

  const done = passed === TESTS.length;
  const status = (i) => (passed > i ? "pass" : phase === "idle" ? "idle" : "wait");

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="truncate font-mono text-xs text-ink">{FILE.name}</span>
          <span className="shrink-0 rounded border border-line px-1.5 py-0.5 font-mono text-[11px] text-muted">{FILE.language}</span>
        </div>
        <button
          type="button"
          onClick={run}
          disabled={phase === "running"}
          className="button-brutal inline-flex items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-cream-dark disabled:opacity-60"
        >
          <svg viewBox="0 0 10 10" className="h-2.5 w-2.5" fill="currentColor" aria-hidden="true">
            <path d="M2 1l7 4-7 4z" />
          </svg>
          {phase === "running" ? "Running…" : "Run tests"}
        </button>
      </div>

      <div className="grow overflow-x-auto border-y border-line bg-cream-dark py-3 font-mono text-xs leading-[1.55]" tabIndex={0} role="region" aria-label={`Source of ${FILE.name}`}>
        <pre className="w-max min-w-full">
          {CODE.map((line, i) => (
            <div key={i} className="flex min-h-[1.55em]">
              <span className="w-10 shrink-0 select-none pr-4 text-right text-muted tabular-nums" aria-hidden="true">{i + 1}</span>
              <code className="whitespace-pre pr-4">{highlight(line)}</code>
            </div>
          ))}
        </pre>
      </div>

      <ul className="divide-y divide-line font-mono text-xs tabular-nums" aria-label="Test cases">
        {TESTS.map(([name, ms], i) => {
          const st = status(i);
          return (
            <li key={name} className="flex items-center justify-between gap-3 px-4 py-1.5">
              <span className={`min-w-0 truncate ${st === "pass" ? "text-ink" : "text-ink-light"}`}>{name}</span>
              <span className="flex shrink-0 items-center gap-3">
                {st === "pass" && <span className="text-muted">{ms} ms</span>}
                <span className={`w-8 text-right ${st === "pass" ? "text-ok" : "text-muted"}`}>{st === "pass" ? "PASS" : st === "wait" ? "···" : "—"}</span>
              </span>
            </li>
          );
        })}
      </ul>

      <p aria-live="polite" className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-4 py-2.5 font-mono text-xs tabular-nums text-muted">
        <span className={done ? "text-ok" : ""}>{passed}/{TESTS.length} passed</span>
        <span>Runtime: {done ? TELEMETRY.runtime : "—"}</span>
        <span>Memory: {done ? TELEMETRY.memory : "—"}</span>
      </p>
    </div>
  );
}
