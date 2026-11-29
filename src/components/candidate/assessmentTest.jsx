import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AptitudeTest from "./aptitudeTest.jsx";
import CodeEditor from "../sandbox.jsx";
import { LANGUAGES } from "../../languages.js";
import { api } from "../../api.js";
import ProctorGuard from "./ProctorGuard.jsx";

function formatTime(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  return `${String(m).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// Outer shell: always joins with the token in the URL. The server resumes the same attempt, so this is
// safe to repeat. Router state is deliberately NOT used: the browser keeps it across a refresh, which
// would show stale answers/Helper state and a wrong countdown.
export default function AssessmentTest() {
  const { token } = useParams();
  const [session, setSession] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [sessionLost, setSessionLost] = useState(false);
  const onSessionLost = useCallback(() => setSessionLost(true), []);
  // Set once the test is submitted, so the proctoring guard and the end warning stop.
  const [finished, setFinished] = useState(false);
  const onFinished = useCallback(() => setFinished(true), []);

  useEffect(() => {
    let ignore = false;
    api("/attempts/join", { method: "POST", body: { token } })
      .then((data) => !ignore && setSession(data))
      .catch((err) => !ignore && setLoadError(err.data?.code === "NOT_STARTED" ? `This assessment opens on ${new Date(err.data.startsAt).toLocaleString()}.` : err.message));
    return () => {
      ignore = true;
    };
  }, [token]);

  if (loadError) {
    return (
      <div className="mt-8 space-y-4">
        <p className="text-sm font-semibold text-red">{loadError}</p>
        <Link to="/candidate/join" className="font-mono text-xs uppercase tracking-widest text-ink-light hover:text-red">
          &larr; Back
        </Link>
      </div>
    );
  }
  if (!session) return <p className="mt-8 text-sm text-ink-light">Loading...</p>;
  if (sessionLost) {
    return (
      <div className="mt-8 space-y-4">
        <p className="text-sm font-semibold text-red">
          This session is no longer active (you were signed out or the account was used elsewhere). Your answers so far are saved.
        </p>
        <Link to="/candidate/auth" className="font-mono text-xs uppercase tracking-widest text-ink-light hover:text-red">
          Sign in again &rarr;
        </Link>
      </div>
    );
  }
  // Aptitude is multiple choice with its own screen; SDE and Non-SDE share the written-answer Test.
  const isSDE = session.attempt.typeOfInterview === "SDE";
  return (
    <>
      {!finished && <EndWarning expiresAt={session.attempt.expiresAt} serverNow={session.now} />}
      {!finished && <ProctorGuard attemptId={session.attempt.id} onSessionLost={onSessionLost} />}
      {session.attempt.typeOfInterview === "Aptitude" ? (
        <AptitudeTest session={session} onFinished={onFinished} />
      ) : (
        <Test session={session} isSDE={isSDE} onFinished={onFinished} />
      )}
    </>
  );
}

// Small non-blocking banner for the last minute. Uses the server's clock (offset taken from the join response),
// and the attempt's expiry, which already reflects any scheduled end time.
function EndWarning({ expiresAt, serverNow }) {
  const [offset] = useState(() => new Date(serverNow).getTime() - Date.now());
  const end = new Date(expiresAt).getTime();
  const [left, setLeft] = useState(() => end - (Date.now() + offset));
  useEffect(() => {
    const t = window.setInterval(() => setLeft(end - (Date.now() + offset)), 1000);
    return () => window.clearInterval(t);
  }, [end, offset]);
  if (left > 60_000 || left <= 0) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 top-4 z-40 -translate-x-1/2 border-[3px] border-ink bg-red px-4 py-2 text-center font-mono text-xs font-bold uppercase tracking-widest text-cream shadow-hard-lg"
    >
      Less than 1 minute left. Your answers will be submitted automatically.
    </div>
  );
}

const MAX_ANSWER_CHARS = 4000;
const MAX_QUESTION_CHARS = 500;
// SDE answers are submitted as a fenced code block, so leave room for the fences and language name.
const MAX_CODE_CHARS = MAX_ANSWER_CHARS - 20;
// Drafts (code or written answers) survive a refresh (sessionStorage can be unavailable, so every access is guarded).
const draftKey = (attemptId, stage) => `idolhire:draft:${attemptId}:${stage}`;
const langKey = (attemptId) => `idolhire:lang:${attemptId}`;
function readSaved(key, fallback) {
  try {
    return window.sessionStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
function writeSaved(key, value) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the draft just won't survive a refresh */
  }
}
function Test({ session, isSDE, onFinished }) {
  const { attempt, questions, answers: savedAnswers, helper, now, format } = session;
  const total = questions.length;
  const noAiCount = format?.noAi ?? 0; // Q1..noAiCount have the Helper locked off; the rest have it on

  // Stages are answered in order and answers are final, so the number of answers is the current stage.
  const [answers, setAnswers] = useState(savedAnswers);
  const current = answers.length;
  const [locked, setLocked] = useState(helper.locked); // Helper locked for the current stage?
  const [messages, setMessages] = useState(helper.messages); // Helper chat for the current stage
  const [question, setQuestion] = useState("");
  const [draft, setDraft] = useState(() => readSaved(draftKey(attempt.id, savedAnswers.length), ""));
  const [language, setLanguage] = useState(() => readSaved(langKey(attempt.id), "javascript"));
  const [output, setOutput] = useState("");
  const [outputFailed, setOutputFailed] = useState(false);
  const [running, setRunning] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [results, setResults] = useState(null); // scores and feedback, once the test is submitted

  const finalizing = !done && current >= total;
  const answering = !done && !finalizing;

  // The server is the authority (it returns 403 for AI calls on no-AI questions); this just keeps the UI in step.
  const aiAllowed = Boolean(questions[current]?.aiAllowed);
  const helperLocked = !aiAllowed || locked; // permanently off on no-AI questions, otherwise locked once the candidate is ready

  // Countdown runs off the server's expiry time, corrected for this browser's clock drift.
  const expiresAt = new Date(attempt.expiresAt).getTime();
  const [clockOffset] = useState(() => new Date(now).getTime() - Date.now());
  const remaining = useCallback(() => Math.max(0, expiresAt - (Date.now() + clockOffset)), [expiresAt, clockOffset]);
  const [timeLeft, setTimeLeft] = useState(remaining);

  // Final submit. The ref stops the timer and the buttons from submitting twice.
  const submittingRef = useRef(false);
  const finish = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await api(`/attempts/${attempt.id}/submit`, { method: "POST" });
      setResults(data.results);
      setDone(true);
    } catch (err) {
      if (err.status === 409) {
        setDone(true); // already submitted (e.g. from another tab)
      } else {
        // 403 = past the grace period: retrying can't help, so don't let the timer loop on it.
        if (err.status !== 403) submittingRef.current = false;
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  }, [attempt.id]);

  // Tick every second; when time runs out, submit whatever has been answered so far.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const left = remaining();
      setTimeLeft(left);
      if (left <= 0) finish();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [remaining, finish]);
  // Every stage answered: hand in automatically instead of waiting for a click.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- submit once every stage is answered
    if (finalizing) finish();
  }, [finalizing, finish]);
  // Tell the page the test is over so it can stop proctoring.
  useEffect(() => {
    if (done) onFinished?.();
  }, [done, onFinished]);
  useEffect(() => {
    writeSaved(draftKey(attempt.id, current), draft);
  }, [attempt.id, current, draft]);
  useEffect(() => {
    if (isSDE) writeSaved(langKey(attempt.id), language);
  }, [isSDE, attempt.id, language]);

  async function runCode() {
    if (!draft.trim() || running) return;
    setRunning(true);
    setOutputFailed(false);
    setOutput("Running...");
    try {
      const res = await api("/sandbox/execute", { method: "POST", body: { language, code: draft } });
      setOutput(res.output || "(no output)");
      setOutputFailed(Boolean(res.error));
    } catch (err) {
      setOutput(err.message);
      setOutputFailed(true);
    } finally {
      setRunning(false);
    }
  }


  async function askHelper(e) {
    e.preventDefault();
    const text = question.trim();
    if (!aiAllowed || !text || asking) return; // never send an AI request on a no-AI question
    setAsking(true);
    setError("");
    try {
      const data = await api(`/attempts/${attempt.id}/helper`, { method: "POST", body: { message: text } });
      setMessages((m) => [...m, { role: "candidate", content: text }, { role: "helper", content: data.reply }]);
      setQuestion("");
    } catch (err) {
      if (err.status === 403 && /locked/i.test(err.message)) setLocked(true);
      setError(err.message);
    } finally {
      setAsking(false);
    }
  }

  async function lockHelper() {
    if (!aiAllowed) return;
    setBusy(true);
    setError("");
    try {
      await api(`/attempts/${attempt.id}/lock`, { method: "POST" });
      setLocked(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitAnswer() {
    const code = draft.trim();
    if (!code) return;
    const text = isSDE ? "```" + language + "\n" + code + "\n```" : code;
    setBusy(true);
    setError("");
    try {
      await api(`/attempts/${attempt.id}/answers`, { method: "POST", body: { questionIndex: current, answer: text } });
      setAnswers((a) => [...a, text]);
      // Fresh Helper and draft for the next stage.
      setLocked(false);
      setMessages([]);
      setQuestion("");
      setDraft("");
      setOutput("");
      setOutputFailed(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Skipping is final, like an answer: the stage is scored 0 without any AI call and the next one opens.
  async function skipQuestion() {
    if (busy || !window.confirm("Skip this question? You can't come back to it.")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/attempts/${attempt.id}/skip`, { method: "POST", body: { questionIndex: current } });
      setAnswers((a) => [...a, ""]);
      setLocked(false);
      setMessages([]);
      setQuestion("");
      setDraft("");
      setOutput("");
      setOutputFailed(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function endTest() {
    if (window.confirm("End the test now? Stages you haven't answered will be left blank.")) finish();
  }

  const errorLine = error && <p className="text-xs font-semibold text-red">{error}</p>;

  return (
    <div className="mt-8 space-y-8">
      {/* Stepper + controls */}
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex min-w-0 max-w-3xl flex-1 items-center gap-3 overflow-x-auto py-1">
          {questions.map((_, i) => {
            const isDone = i < current || done;
            const active = answering && i === current;
            const style = active
              ? "border-red bg-cream-light text-red"
              : isDone
                ? "border-blue bg-blue/15 text-blue"
                : "border-ink/30 text-ink-light";
            return (
              <Fragment key={i}>
                {i > 0 && (
                  <span className={`min-w-4 flex-1 ${i === noAiCount ? "h-1 bg-ink/60" : "h-0.5 bg-ink/20"}`} />
                )}
                <span
                  aria-label={`Stage ${i + 1}${questions[i].aiAllowed ? ", AI help" : ", no AI help"}${isDone ? " (answered)" : active ? " (current)" : ""}`}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[3px] font-mono text-sm font-bold ${style}`}
                >
                  {isDone ? "\u2713" : i + 1}
                </span>
              </Fragment>
            );
          })}
        </div>

        {!done && (
          <div className="flex items-center gap-4">
            <span
              className={`flex items-center gap-2 border-2 px-3 py-1.5 font-mono text-sm tabular-nums ${
                timeLeft <= 60_000 ? "border-red font-bold text-red" : "border-ink/30 bg-cream-light text-ink-light"
              }`}
              aria-label="Time remaining"
            >
              <span className="h-2 w-2 rounded-full bg-blue" />
              {formatTime(timeLeft)}
            </span>
            <button
              type="button"
              onClick={endTest}
              disabled={busy}
              className="button-brutal border-[3px] border-red bg-cream-light px-6 py-3 text-sm font-bold uppercase tracking-wide text-red hover:bg-red hover:text-cream disabled:cursor-not-allowed disabled:opacity-40"
            >
              End test
            </button>
          </div>
        )}
      </div>

      {done && (
        <div className="space-y-6 border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
          <div className="space-y-2">
            <h2 className="font-display text-xl uppercase tracking-tight text-ink">Test submitted</h2>
            <p className="text-base">Your responses have been sent to the recruiter.</p>
          </div>

          {results?.overallFeedback && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold uppercase tracking-wide text-ink">Overall feedback</h3>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{results.overallFeedback}</p>
            </div>
          )}

          {results?.stages.length > 0 ? (
            <ul className="space-y-3">
              {results.stages.map((r) => (
                <li key={r.stage} className="border-2 border-ink/20 px-4 py-3 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono text-xs uppercase tracking-widest text-ink-light">
                      Stage {r.stage + 1}
                      {format ? ` \u00b7 ${r.aiAllowed ? "With AI" : "Without AI"}` : ""}
                    </span>
                    <span className="font-mono font-bold">{r.score}/5</span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap">{r.rationale}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-light">Scores aren&rsquo;t available yet.</p>
          )}
        </div>
      )}

      {finalizing && (
        <div className="space-y-5 border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
          <p className="text-base">All stages answered. Finalizing...</p>
          {busy && <p className="text-sm text-ink-light">Grading your answers. This can take a minute.</p>}
          {errorLine}
          <button
            type="button"
            onClick={finish}
            disabled={busy}
            className="button-brutal border-[3px] border-ink bg-red px-6 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? "Grading..." : "Get final results"}
          </button>
        </div>
      )}

      {answering && (
        <>
          {/* The stage */}
          <div className="space-y-4 border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-block border-2 border-yellow-dark bg-yellow/30 px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-ink">
                Stage {current + 1} of {total}
              </span>
              {format && (
                <span
                  className={`inline-block border-2 px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest ${
                    aiAllowed ? "border-blue bg-blue/10 text-blue" : "border-red bg-red/10 text-red"
                  }`}
                >
                  {aiAllowed ? "AI help enabled" : "No AI help"}
                </span>
              )}
              <button
                type="button"
                onClick={skipQuestion}
                disabled={busy}
                className="ml-auto border-2 border-ink bg-cream-light px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-ink hover:bg-cream-dark disabled:cursor-not-allowed disabled:opacity-40"
              >
                Skip this question
              </button>
            </div>
            {format && (
              <p className="font-mono text-xs uppercase tracking-widest text-ink-light">
                {aiAllowed
                  ? `Part 2 \u00b7 With AI \u00b7 Question ${current + 1 - noAiCount} of ${format.ai}`
                  : `Part 1 \u00b7 Without AI \u00b7 Question ${current + 1} of ${format.noAi}`}
              </p>
            )}
            <p className="whitespace-pre-wrap text-lg leading-relaxed text-ink">{questions[current].prompt}</p>
            {questions[current].trapClaim && (
              <blockquote className="space-y-1 border-l-4 border-blue bg-blue/5 px-4 py-3">
                <span className="block font-mono text-xs uppercase tracking-widest text-ink-light">AI copilot says</span>
                <p className="whitespace-pre-wrap text-sm">{questions[current].trapClaim}</p>
              </blockquote>
            )}
          </div>

          {/* Helper: not rendered at all on no-AI questions */}
          {!aiAllowed && format && (
            <div className="space-y-1 border-[3px] border-dashed border-red/60 bg-red/5 p-6" role="note">
              <h2 className="text-sm font-bold uppercase tracking-wide text-red">AI Helper disabled</h2>
              <p className="text-sm text-ink-light">
                Questions 1&ndash;{noAiCount} are answered on your own. The AI Helper unlocks from question {noAiCount + 1}.
              </p>
            </div>
          )}
          {aiAllowed && (
          <div className="space-y-4 border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
            <h2 className="text-sm font-bold uppercase tracking-wide text-ink">
              {locked ? "Helper locked" : "Ask the Helper for hints"}
            </h2>

            {messages.length > 0 && (
              <ul className="space-y-3" aria-live="polite">
                {messages.map((m, i) => (
                  <li
                    key={i}
                    className={`whitespace-pre-wrap border-2 px-3 py-2 text-sm ${
                      m.role === "candidate" ? "border-ink/20 bg-cream" : "border-blue/40 bg-blue/5"
                    }`}
                  >
                    <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-light">
                      {m.role === "candidate" ? "You" : "Helper"}
                    </span>
                    {m.content}
                  </li>
                ))}
              </ul>
            )}

            {locked ? (
              <p className="text-sm text-ink-light">The Helper is locked for the rest of this stage.</p>
            ) : (
              <>
                <form onSubmit={askHelper} className="flex gap-3">
                  <input
                    className="min-w-0 flex-1 border-2 border-ink bg-cream-light px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-ink-light/50 focus:border-blue focus:ring-2 focus:ring-blue/30"
                    placeholder="Ask a question..."
                    maxLength={MAX_QUESTION_CHARS}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    disabled={asking}
                  />
                  <button
                    type="submit"
                    disabled={asking || !question.trim()}
                    className="button-brutal border-2 border-ink bg-cream-light px-5 py-2 text-sm font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {asking ? "..." : "Ask"}
                  </button>
                </form>
                <p className="text-sm text-ink-light">
                  Once you&rsquo;re ready to answer, the Helper locks for the rest of this stage.
                </p>
                <button
                  type="button"
                  onClick={lockHelper}
                  disabled={busy || asking}
                  className="button-brutal border-[3px] border-ink bg-red px-6 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  I&rsquo;m ready to answer
                </button>
              </>
            )}
            {!locked && errorLine}
          </div>
          )}

           {/* SDE: the editor is available from the start; submitting also locks the Helper */}
          {isSDE && (
            <div className="space-y-4 border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-bold uppercase tracking-wide text-ink">Your solution</span>
                <select
                  aria-label="Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="border-2 border-ink bg-cream-light px-2 py-1 font-mono text-sm text-ink outline-none focus:border-blue"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
              {language === "java" && (
                <p className="text-xs text-ink-light">
                  Java: put your code in <code className="font-mono">public class Main</code>.
                </p>
              )}
              <div className="overflow-hidden border-2 border-ink">
                <CodeEditor value={draft} onChange={setDraft} language={language} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={runCode}
                  disabled={running || !draft.trim()}
                  className="button-brutal border-2 border-ink bg-cream-light px-5 py-2 text-sm font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {running ? "Running..." : "Run code"}
                </button>
                <p className={`font-mono text-xs ${draft.length > MAX_CODE_CHARS ? "font-bold text-red" : "text-ink-light"}`}>
                  {draft.length}/{MAX_CODE_CHARS}
                </p>
              </div>
              <div className="border-2 border-ink/30 bg-cream p-3">
                <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-light">Output</span>
                <pre className={`max-h-48 overflow-auto whitespace-pre-wrap font-mono text-sm ${outputFailed ? "text-red" : "text-ink"}`}>
                  {output || "Run your code to see its output here."}
                </pre>
              </div>
              <p className="text-sm text-ink-light">
                {aiAllowed ? "Submitting is final, and the Helper locks for the rest of this stage." : "Submitting is final."}
              </p>
              {busy && <p className="text-sm text-ink-light">Saving and grading your answer...</p>}
              {errorLine}
              <button
                type="button"
                onClick={submitAnswer}
                disabled={busy || !draft.trim() || draft.length > MAX_CODE_CHARS}
                className="button-brutal border-[3px] border-ink bg-red px-6 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? "Submitting..." : current === total - 1 ? "Submit final answer" : "Submit answer"}
              </button>
            </div>
          )}

          {/* Written answer (only once the Helper is locked) */}
          {!isSDE && helperLocked && (
            <div className="space-y-4 border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
              <label htmlFor="answer" className="block text-sm font-bold uppercase tracking-wide text-ink">
                Your answer
              </label>
              <textarea
                id="answer"
                rows={8}
                maxLength={MAX_ANSWER_CHARS}
                autoFocus
                className="w-full border-2 border-ink bg-cream-light px-3 py-2 text-sm leading-relaxed text-ink outline-none transition-colors placeholder:text-ink-light/50 focus:border-blue focus:ring-2 focus:ring-blue/30"
                placeholder="Write your answer here. It can't be changed once submitted."
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <p className="text-right font-mono text-xs text-ink-light">
                {draft.length}/{MAX_ANSWER_CHARS}
              </p>
              {busy && <p className="text-sm text-ink-light">Saving and grading your answer...</p>}
              {errorLine}
              <button
                type="button"
                onClick={submitAnswer}
                disabled={busy || !draft.trim()}
                className="button-brutal border-[3px] border-ink bg-red px-6 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? "Submitting..." : current === total - 1 ? "Submit final answer" : "Submit answer"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}