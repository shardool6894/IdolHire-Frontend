import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api.js";

function formatTime(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  return `${String(m).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

const letter = (i) => String.fromCharCode(65 + i);

// Aptitude interview: one multiple-choice question at a time, graded by the server, no Helper.
// The session comes from the join page (same shape as the other interview types).
export default function AptitudeTest({ session, onFinished }) {
  const { attempt, questions, answers: savedAnswers, now } = session;
  const total = questions.length;

  // Answers are final and taken in order, so the number of answers is the current question.
  const [answers, setAnswers] = useState(savedAnswers);
  const current = answers.length;
  const [selected, setSelected] = useState(null); // index of the option picked for the current question
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [results, setResults] = useState(null);

  const finalizing = !done && current >= total;
  const answering = !done && !finalizing;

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

  // Tell the page the test is over so it can stop proctoring.
  useEffect(() => {
    if (done) onFinished?.();
  }, [done, onFinished]);

  async function submitAnswer() {
    if (selected === null || busy) return;
    setBusy(true);
    setError("");
    try {
      await api(`/attempts/${attempt.id}/answers`, {
        method: "POST",
        body: { questionIndex: current, answer: String(selected) },
      });
      setAnswers((a) => [...a, String(selected)]);
      setSelected(null);
      setBusy(false);
      // Last question: there is nothing left to do, so hand in straight away.
      if (current + 1 >= total) await finish();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  // Skipping is final, like an answer: the question counts as wrong and the next one opens.
  async function skipQuestion() {
    if (busy || !window.confirm("Skip this question? You can't come back to it.")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/attempts/${attempt.id}/skip`, { method: "POST", body: { questionIndex: current } });
      setAnswers((a) => [...a, ""]);
      setSelected(null);
      setBusy(false);
      if (current + 1 >= total) await finish();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function endTest() {
    if (window.confirm("End the test now? Questions you haven't answered will count as wrong.")) finish();
  }

  const errorLine = error && <p className="text-xs font-semibold text-red">{error}</p>;
  const stageResult = (i) => results?.stages.find((s) => s.stage === i);

  return (
    <div className="mt-8 space-y-8">
      {/* Progress + controls */}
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
                {i > 0 && <span className="h-0.5 min-w-4 flex-1 bg-ink/20" />}
                <span
                  aria-label={`Question ${i + 1}${isDone ? " (answered)" : active ? " (current)" : ""}`}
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

          {results?.overallFeedback && <p className="text-lg font-semibold text-ink">{results.overallFeedback}</p>}

          {results && (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {questions.map((_, i) => {
                const r = stageResult(i);
                const label = !r ? "Not answered" : r.score > 0 ? "Correct" : "Incorrect";
                const style = !r
                  ? "border-ink/20 text-ink-light"
                  : r.score > 0
                    ? "border-blue bg-blue/10 text-blue"
                    : "border-red/60 bg-red/5 text-red";
                return (
                  <li key={i} className={`border-2 px-3 py-2 text-center ${style}`}>
                    <span className="block font-mono text-xs uppercase tracking-widest">Q{i + 1}</span>
                    <span className="text-sm font-bold">{label}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {finalizing && (
        <div className="space-y-5 border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
          <p className="text-base">All questions answered. Submitting...</p>
          {errorLine}
          <button
            type="button"
            onClick={finish}
            disabled={busy}
            className="button-brutal border-[3px] border-ink bg-red px-6 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? "Submitting..." : "Get final results"}
          </button>
        </div>
      )}

      {answering && (
        <div className="space-y-6 border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
          <span className="inline-block border-2 border-yellow-dark bg-yellow/30 px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-ink">
            Question {current + 1} of {total}
          </span>
          <p className="whitespace-pre-wrap text-lg leading-relaxed text-ink">{questions[current].prompt}</p>

          <fieldset className="space-y-3">
            <legend className="sr-only">Choose one answer</legend>
            {(questions[current]?.options ?? []).map((option, i) => {
              const picked = selected === i;
              return (
                <label
                  key={i}
                  className={`flex cursor-pointer items-center gap-4 border-2 px-4 py-3 text-base transition-colors ${
                    picked ? "border-red bg-red/5 text-ink" : "border-ink/30 hover:border-ink"
                  }`}
                >
                  <input
                    type="radio"
                    name={`question-${current}`}
                    value={i}
                    checked={picked}
                    onChange={() => setSelected(i)}
                    disabled={busy}
                    className="h-4 w-4 shrink-0 accent-red"
                  />
                  <span className="font-mono text-sm font-bold text-ink-light">{letter(i)}</span>
                  <span className="whitespace-pre-wrap">{option}</span>
                </label>
              );
            })}
          </fieldset>

          <p className="text-sm text-ink-light">Answers are final once submitted. There's no going back to a previous question.</p>
          {errorLine}
          <button
            type="button"
            onClick={submitAnswer}
            disabled={busy || selected === null}
            className="button-brutal border-[3px] border-ink bg-red px-6 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? "Submitting..." : current === total - 1 ? "Submit final answer" : "Submit answer"}
          </button>
          <button
            type="button"
            onClick={skipQuestion}
            disabled={busy}
            className="ml-3 border-[3px] border-ink bg-cream-light px-6 py-3 text-sm font-bold uppercase tracking-wide text-ink hover:bg-cream-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            Skip this question
          </button>
        </div>
      )}
    </div>
  );
}