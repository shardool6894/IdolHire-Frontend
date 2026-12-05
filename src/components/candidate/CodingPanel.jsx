import { useState } from "react";
import CodeEditor from "../sandbox.jsx";
import { LANGUAGES } from "../../languages.js";
import { api } from "../../api.js";

// Mirrors the server's limit for a coding answer.
const MAX_CODE_CHARS = 10000;

// Code survives a refresh, one draft per question and language (sessionStorage can be unavailable).
const codeKey = (attemptId, stage, lang) => `idolhire:code:${attemptId}:${stage}:${lang}`;
const langKey = (attemptId) => `idolhire:lang:${attemptId}`;
function readSaved(key) {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeSaved(key, value) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    /* the draft just won't survive a refresh */
  }
}

// What the candidate actually waited (queue + compile + run + network). The runner's own per-case time only
// counts the program, so it is a few milliseconds even when the whole run took seconds.
const formatElapsed = (ms) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);

const PASSED = "border-blue bg-blue/10 text-blue";
const FAILED = "border-red bg-red/10 text-red";

function CaseRow({ c }) {
  const ok = c.verdict === "passed";
  return (
    <li className="border-2 border-ink/20 bg-cream">
      <div className="flex flex-wrap items-center gap-3 px-3 py-2">
        <span className="font-mono text-xs font-bold uppercase tracking-widest text-ink-light">
          {c.sample ? `Sample ${c.index + 1}` : `Hidden ${c.index + 1}`}
        </span>
        <span className={`border-2 px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-widest ${ok ? PASSED : FAILED}`}>{c.label}</span>
        {Number.isFinite(c.timeMs) && <span className="font-mono text-xs text-ink-light">{c.timeMs} ms program time</span>}
      </div>
      {c.sample && !ok && (
        <div className="grid gap-2 border-t-2 border-ink/10 p-3 text-xs sm:grid-cols-3">
          {[
            ["Input", c.input],
            ["Expected", c.expected],
            ["Your output", c.error && !c.actual ? c.error : c.actual],
          ].map(([label, text]) => (
            <div key={label}>
              <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-light">{label}</span>
              <pre className="max-h-32 overflow-auto whitespace-pre-wrap border border-ink/20 bg-cream-light p-2 font-mono">{text || "(empty)"}</pre>
            </div>
          ))}
        </div>
      )}
    </li>
  );
}

// A coding question judged by test cases. The server decides which cases exist: this only ever sees the samples.
export default function CodingPanel({ attemptId, stage, coding, busy, error, isLast, onSubmit }) {
  const options = LANGUAGES.filter((l) => coding.languages.includes(l.id));
  const [language, setLanguage] = useState(() => {
    const saved = readSaved(langKey(attemptId));
    return options.some((o) => o.id === saved) ? saved : options[0].id;
  });
  const [codes, setCodes] = useState(() =>
    Object.fromEntries(options.map((o) => [o.id, readSaved(codeKey(attemptId, stage, o.id)) ?? coding.starterCode[o.id] ?? ""]))
  );
  const [tab, setTab] = useState("samples"); // "samples" | "custom"
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [runError, setRunError] = useState("");
  const [stdin, setStdin] = useState("");
  const [customOut, setCustomOut] = useState(null);

  const code = codes[language] ?? "";
  const tooLong = code.length > MAX_CODE_CHARS;

  function changeCode(value) {
    setCodes((c) => ({ ...c, [language]: value }));
    writeSaved(codeKey(attemptId, stage, language), value);
  }
  function changeLanguage(next) {
    setLanguage(next);
    writeSaved(langKey(attemptId), next);
    setResult(null);
    setCustomOut(null);
    setRunError("");
  }
  function resetStarter() {
    if (window.confirm("Replace your code in this language with the starter code?")) changeCode(coding.starterCode[language] ?? "");
  }

  async function run() {
    if (running || !code.trim() || tooLong) return;
    setRunning(true);
    setRunError("");
    const started = performance.now();
    try {
      if (tab === "samples") {
        const res = await api(`/attempts/${attemptId}/run-tests`, { method: "POST", body: { language, code } });
        setResult({ ...res, elapsedMs: performance.now() - started });
      } else {
        const res = await api("/sandbox/execute", { method: "POST", body: { language, code, stdin } });
        setCustomOut({ ...res, elapsedMs: performance.now() - started });
      }
    } catch (err) {
      setRunError(err.message);
    } finally {
      setRunning(false);
    }
  }

  const tabClass = (name) =>
    `border-2 px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest ${
      tab === name ? "border-ink bg-ink text-cream" : "border-ink/30 text-ink-light hover:border-ink"
    }`;

  return (
    <div className="space-y-4 border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-bold uppercase tracking-wide text-ink">Your solution</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={resetStarter}
            className="font-mono text-xs uppercase tracking-widest text-ink-light underline hover:text-red"
          >
            Reset code
          </button>
          <select
            aria-label="Language"
            value={language}
            onChange={(e) => changeLanguage(e.target.value)}
            className="border-2 border-ink bg-cream-light px-2 py-1 font-mono text-sm text-ink outline-none focus:border-blue"
          >
            {options.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-xs text-ink-light">
        Your program reads from standard input and prints to standard output. The starter code already reads the input: write the
        part marked in it. Limit: {coding.timeLimitMs / 1000}s per test case (more for slower languages), {coding.memoryLimitMb} MB.
        {language === "java" && (
          <>
            {" "}
            Java: keep <code className="font-mono">public class Main</code>.
          </>
        )}
      </p>

      <details className="border-2 border-ink/20 bg-cream px-3 py-2" open>
        <summary className="cursor-pointer font-mono text-xs font-bold uppercase tracking-widest text-ink">
          Sample cases ({coding.samples.length})
        </summary>
        <div className="mt-3 space-y-3">
          {coding.samples.map((s, i) => (
            <div key={i} className="grid gap-2 text-xs sm:grid-cols-2">
              <div>
                <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-light">Sample {i + 1} input</span>
                <pre className="max-h-32 overflow-auto whitespace-pre-wrap border border-ink/20 bg-cream-light p-2 font-mono">{s.input}</pre>
              </div>
              <div>
                <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-light">Expected output</span>
                <pre className="max-h-32 overflow-auto whitespace-pre-wrap border border-ink/20 bg-cream-light p-2 font-mono">{s.expected}</pre>
              </div>
            </div>
          ))}
          {coding.hiddenCount > 0 && (
            <p className="text-xs text-ink-light">
              {coding.hiddenCount} more test case{coding.hiddenCount === 1 ? "" : "s"} are hidden and run when you submit. They include
              edge cases and large inputs, so think about speed.
            </p>
          )}
        </div>
      </details>

      <div className="overflow-hidden border-2 border-ink">
        <CodeEditor value={code} onChange={changeCode} language={language} height="380px" />
      </div>
      <p className={`text-right font-mono text-xs ${tooLong ? "font-bold text-red" : "text-ink-light"}`}>
        {code.length}/{MAX_CODE_CHARS}
      </p>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={tabClass("samples")} onClick={() => setTab("samples")}>
            Sample tests
          </button>
          <button type="button" className={tabClass("custom")} onClick={() => setTab("custom")}>
            Custom input
          </button>
          <button
            type="button"
            onClick={run}
            disabled={running || !code.trim() || tooLong}
            className="button-brutal ml-auto border-2 border-ink bg-cream-light px-5 py-2 text-sm font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-40"
          >
            {running ? "Running..." : tab === "samples" ? "Run sample tests" : "Run"}
          </button>
        </div>

        {tab === "custom" && (
          <textarea
            aria-label="Custom input"
            rows={4}
            maxLength={2000}
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            placeholder="Input for your program (standard input)"
            className="w-full border-2 border-ink bg-cream-light px-3 py-2 font-mono text-xs text-ink outline-none focus:border-blue"
          />
        )}

        {runError && <p className="text-xs font-semibold text-red">{runError}</p>}

        {tab === "samples" && result && (
          <div className="space-y-2" aria-live="polite">
            <p className={`font-mono text-sm font-bold ${result.passed === result.total ? "text-blue" : "text-red"}`}>
              {result.compileError ? "Compilation error" : `Sample tests: ${result.passed}/${result.total} passed`}
              {Number.isFinite(result.elapsedMs) && <span className="ml-2 font-normal text-ink-light">(ran in {formatElapsed(result.elapsedMs)})</span>}
            </p>
            {result.compileError ? (
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap border-2 border-red/40 bg-red/5 p-3 font-mono text-xs text-red">
                {result.compileError}
              </pre>
            ) : (
              <ul className="space-y-2">
                {result.cases.map((c) => (
                  <CaseRow key={c.index} c={c} />
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "custom" && customOut && (
          <pre
            className={`max-h-48 overflow-auto whitespace-pre-wrap border-2 border-ink/30 bg-cream p-3 font-mono text-sm ${
              customOut.error ? "text-red" : "text-ink"
            }`}
          >
            {customOut.output || "(no output)"}
            {Number.isFinite(customOut.elapsedMs) && `

Finished in ${formatElapsed(customOut.elapsedMs)}${Number.isFinite(customOut.timeMs) ? ` (program time ${customOut.timeMs} ms)` : ""}`}
          </pre>
        )}
      </div>

      <p className="text-sm text-ink-light">
        Submitting is final. Your code is run against every test case, hidden ones included, and the result is your score.
      </p>
      {busy && <p className="text-sm text-ink-light">Running all test cases. This can take a few seconds...</p>}
      {error && <p className="text-xs font-semibold text-red">{error}</p>}
      <button
        type="button"
        onClick={() => onSubmit(language, code)}
        disabled={busy || !code.trim() || tooLong}
        className="button-brutal border-[3px] border-ink bg-red px-6 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        {busy ? "Submitting..." : isLast ? "Submit final answer" : "Submit answer"}
      </button>
    </div>
  );
}
