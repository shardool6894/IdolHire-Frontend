import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api.js";
import FollowUpReview from "./FollowUpReview.jsx";
import { followUpPayload, missingFollowUps, pendingFollowUps } from "./followUpDraft.js";

const inputClass =
  "w-full border-2 border-ink bg-cream-light px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-ink-light/50 focus:border-blue focus:ring-2 focus:ring-blue/30";
const interviewInputClass = inputClass + " interview-input";

// Suggested length per interview type. SDE and Non-SDE are now 10 questions (5 without AI, then 5 with AI).
const DEFAULT_MINUTES = { SDE: 100, "Non-SDE": 85 }; // includes the aptitude section
const MAX_QUESTIONS = 50;

// Mirrors the server: the first ceil(n/2) slots have no AI help, the rest do. Seeded questions fill each
// half in order; a slot with no seeded question left has `prompt: undefined` and must be written by the recruiter.
function buildSlots(questions, count) {
  const noAi = Math.ceil(count / 2);
  const poolNo = questions.filter((q) => !q.aiAllowed);
  const poolAi = questions.filter((q) => q.aiAllowed);
  return Array.from({ length: count }, (_, i) => {
    const aiAllowed = i >= noAi;
    return { aiAllowed, prompt: (aiAllowed ? poolAi[i - noAi] : poolNo[i])?.prompt };
  });
}

export default function NewAssessment() {
  const navigate = useNavigate();

  const [sequences, setSequences] = useState([]);
  const [interviewType, setInterviewType] = useState("SDE");
  const [sequenceId, setSequenceId] = useState("");
  const [duration, setDuration] = useState(DEFAULT_MINUTES.SDE); // matches the initial type
  const [durationEdited, setDurationEdited] = useState(false); // once the recruiter types a value, stop overriding it
  const [questionCount, setQuestionCount] = useState("10");
  const [startsAt, setStartsAt] = useState(""); // datetime-local strings, optional
  const [endsAt, setEndsAt] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingSequences, setLoadingSequences] = useState(true);
  const [error, setError] = useState("");
  // Own questions replacing seeded slots: { [slotIndex]: { prompt, guidance } }. Slots depend on the
  // chosen sequence, so this is cleared whenever the type or sequence changes.
  const [customs, setCustoms] = useState({});
  // Follow-ups after each main question: { [slotIndex]: 0-4 }, chosen per question. The AI's drafts are approved below.
  const [followUpCounts, setFollowUpCounts] = useState({});
  const [followUpDraft, setFollowUpDraft] = useState(null);

  // Switching the interview type must immediately drop the previous type's list and selection.
  // Otherwise the old sequenceId stays selected (and submittable) until the new list arrives,
  // which could pair e.g. an SDE interview with a Non-SDE sequence.
  function changeInterviewType(next) {
    setInterviewType(next);
    setSequences([]);
    setSequenceId("");
    setCustoms({});
    setFollowUpCounts({});
    setQuestionCount("10");
    setError("");
    setLoadingSequences(true);
    if (!durationEdited) setDuration(DEFAULT_MINUTES[next]);
  }

  // Fetch the question sequences for the selected interview type.
  useEffect(() => {
    // If the type changes again before this response lands, ignore the stale response so it
    // can't overwrite the list for the type that is actually selected.
    let ignore = false;

    api(`/question-sequences?typeOfInterview=${encodeURIComponent(interviewType)}`)
      .then((data) => {
        if (ignore) return;
        setSequences(data.sequences);
        setSequenceId(data.sequences[0]?.id ?? ""); // blank if none exist for this type
        if (data.sequences[0]?.questions) {
          setQuestionCount(String(Math.min(MAX_QUESTIONS, data.sequences[0].questions.length)));
        }
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      })
      .finally(() => {
        if (!ignore) setLoadingSequences(false);
      });

    return () => {
      ignore = true;
    };
  }, [interviewType]);

  const selected = sequences.find((s) => s.id === sequenceId);
  const maxCount = MAX_QUESTIONS; // can go beyond the seeded questions by writing your own
  const count = Number(questionCount);
  const countValid = Number.isInteger(count) && count >= 1 && count <= maxCount;

  // Slots the sequence can't fill are always custom; replaced slots are the ones the recruiter chose.
  const slots = countValid ? buildSlots(selected?.questions ?? [], count) : [];
  const customQuestions = slots.flatMap((slot, i) => {
    const c = customs[i] ?? (slot.prompt ? null : { prompt: "", guidance: "" });
    return c ? [{ index: i, prompt: c.prompt.trim(), guidance: (c.guidance ?? "").trim() || undefined }] : [];
  });
  // The main questions as the examiner sees them: follow-ups are only valid for exactly these.
  const mains = slots.map((slot, index) => ({ index, prompt: customs[index]?.prompt?.trim() || slot.prompt || "" }));
  // The drafts stay valid while the main questions are unchanged, so changing one question's number keeps the rest.
  const followUpSignature = JSON.stringify([interviewType, sequenceId, count, customQuestions]);
  const skippedSlots = followUpDraft?.signature === followUpSignature ? followUpDraft.skipped : []; // coding / multiple-choice
  // How many follow-ups each main question gets (a question the server can't give any gets 0).
  const counts = slots.map((_, i) => (skippedSlots.includes(i) ? 0 : followUpCounts[i] ?? 0));
  const wantsFollowUps = counts.some((n) => n > 0);
  const totalQuestions = count + counts.reduce((a, b) => a + b, 0);

  // Aptitude (multiple choice) is the first section of every interview: pick a bank and how many questions.
  const [aptSets, setAptSets] = useState([]);
  const [aptSetId, setAptSetId] = useState("");
  const [aptCount, setAptCount] = useState("");
  useEffect(() => {
    api("/question-sequences?typeOfInterview=Aptitude")
      .then((data) => {
        setAptSets(data.sequences);
        setAptSetId(data.sequences[0]?.id ?? "");
      })
      .catch((err) => setError(err.message));
  }, []);
  const aptCountValid = Number.isInteger(Number(aptCount)) && Number(aptCount) >= 1 && Number(aptCount) <= 30;

  async function createAssessment(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    if (!countValid) {
      setLoading(false);
      return setError(`Number of questions must be a whole number from 1 to ${maxCount}`);
    }
    const empty = customQuestions.find((c) => !c.prompt);
    if (empty) {
      setLoading(false);
      return setError(`Write your question for Q${empty.index + 1}, or switch it back to the seeded one.`);
    }
    if (!aptSetId || !aptCountValid) {
      setLoading(false);
      return setError("Pick an aptitude question set and a number of aptitude questions (1 to 30).");
    }
    if (wantsFollowUps) {
      if (!followUpDraft || followUpDraft.signature !== followUpSignature) {
        setLoading(false);
        return setError("Draft the follow-up questions with the AI and approve them first, or set every question's follow-ups to none.");
      }
      const toDraft = missingFollowUps(followUpDraft, counts).length;
      if (toDraft > 0) {
        setLoading(false);
        return setError(`${toDraft} question${toDraft === 1 ? " has" : "s have"} no drafted follow-ups yet. Click "Draft the missing ones".`);
      }
      const waiting = pendingFollowUps(followUpDraft, counts);
      if (waiting > 0) {
        setLoading(false);
        return setError(`${waiting} follow-up question${waiting === 1 ? " is" : "s are"} still waiting for your approval.`);
      }
    }
    try {
      await api("/assessments", {
        method: "POST",
        body: {
          typeOfInterview: interviewType,
          questionSequenceId: sequenceId,
          durationMinutes: Number(duration),
          questionCount: count,
          aptitudeSequenceId: aptSetId,
          aptitudeCount: Number(aptCount),
          startsAt: startsAt ? new Date(startsAt).toISOString() : undefined,
          endsAt: endsAt ? new Date(endsAt).toISOString() : undefined,
          customQuestions: customQuestions.length ? customQuestions : undefined,
          followUpCounts: wantsFollowUps ? counts : undefined,
          followUps: wantsFollowUps ? followUpPayload(followUpDraft, counts) : undefined,
        },
      });
      navigate("/recruiter/assessments");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b-2 border-ink px-4 py-4 sm:px-8">
          <div className="flex items-baseline gap-3">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="transition-opacity hover:opacity-70"
            >
              <span className="flex items-center gap-2 font-display text-base uppercase tracking-tight text-ink">
                <span className="inline-block h-2.5 w-2.5 shrink-0 border-2 border-ink bg-red" />
                idolHire
              </span>
            </button>
            <span className="hidden font-mono text-xs uppercase tracking-widest text-ink-light sm:inline">
              Recruiter
            </span>
          </div>
        </div>

        <div className="mt-8">
          <div className={`mx-auto space-y-5 border-2 border-ink bg-cream-light p-6 shadow-hard max-w-2xl`}>
            <h2 className="font-display text-lg uppercase tracking-tight text-ink">New assessment</h2>
            <form className="space-y-4" onSubmit={createAssessment}>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-ink-light">Type Of Interview?</span>
                <select
                  className={interviewInputClass}
                  required
                  value={interviewType}
                  onChange={(e) => changeInterviewType(e.target.value)}
                >
                  <option value="SDE">SDE</option>
                  <option value="Non-SDE">Non-SDE</option>
                </select>
              </label>
              <div className="space-y-1 border-2 border-dashed border-ink/40 bg-cream px-3 py-2 text-xs">
                <p className="font-bold uppercase tracking-wide text-ink">Interview flow</p>
                <p className="text-ink-light">
                  <span className="font-bold text-ink">1. Aptitude</span> (multiple choice, auto-graded).{" "}
                  <span className="font-bold text-red">2. Without AI help</span> (first half of the written questions, Helper locked on the server).{" "}
                  <span className="font-bold text-blue">3. With AI help</span> (second half, Helper enabled and tracked).
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="col-span-2 block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-ink-light">Aptitude question set</span>
                  <select className={inputClass} required value={aptSetId} onChange={(e) => setAptSetId(e.target.value)} disabled={aptSets.length === 0}>
                    {aptSets.length === 0 && <option value="">No aptitude sets available (run npm run seed)</option>}
                    {aptSets.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-ink-light">Aptitude questions</span>
                  <input className={inputClass} type="number" min="1" max="30" required value={aptCount} onChange={(e) => setAptCount(e.target.value)} placeholder="e.g. 10" />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-ink-light">Question sequence</span>
                <select
                  className={inputClass}
                  required
                  value={sequenceId}
                  onChange={(e) => {
                    setSequenceId(e.target.value);
                    setCustoms({});
                    setFollowUpCounts({});
                    const next = sequences.find((x) => x.id === e.target.value);
                    if (next?.questions) {
                      setQuestionCount(String(Math.min(MAX_QUESTIONS, next.questions.length)));
                    }
                  }}
                  disabled={loadingSequences || sequences.length === 0}
                >
                  {sequences.length === 0 && (
                    <option value="">{loadingSequences ? "Loading…" : "No 5 + 5 sequences available (run npm run seed)"}</option>
                  )}
                  {sequences.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-ink-light">
                  Number of written questions (without + with AI)
                </span>
                <input
                  className={inputClass}
                  type="number"
                  min="1"
                  max={maxCount}
                  step="1"
                  required
                  value={questionCount}
                  onChange={(e) => setQuestionCount(e.target.value)}
                />
              </label>

              {selected?.questions && countValid && (
                <QuestionSlots questions={selected.questions} count={count} customs={customs} setCustoms={setCustoms} followUpCounts={followUpCounts} setFollowUpCounts={setFollowUpCounts} />
              )}

              {wantsFollowUps && countValid && selected && (
                <FollowUpReview
                  request={{ typeOfInterview: interviewType, questionSequenceId: sequenceId, questionCount: count, customQuestions: customQuestions.length ? customQuestions : undefined }}
                  counts={counts}
                  mains={mains}
                  draft={followUpDraft}
                  setDraft={setFollowUpDraft}
                  signature={followUpSignature}
                />
              )}
              {wantsFollowUps && (
                <p className="font-mono text-xs text-ink-light">
                  {count} main + {totalQuestions - count} follow-ups = <b className="text-ink">{totalQuestions} questions</b> for each candidate (plus aptitude).
                </p>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-ink-light">Duration (minutes)</span>
                <input
                  className={inputClass}
                  min="1"
                  max="480"
                  step="1"
                  required
                  type="number"
                  value={duration}
                  onChange={(e) => {
                    setDuration(e.target.value);
                    setDurationEdited(true);
                  }}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  ["Start time (optional)", startsAt, setStartsAt],
                  ["End time (optional)", endsAt, setEndsAt],
                ].map(([label, value, set]) => (
                  <label key={label} className="block space-y-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-ink-light">{label}</span>
                    <input className={inputClass} type="datetime-local" value={value} onChange={(e) => set(e.target.value)} />
                  </label>
                ))}
              </div>
              <p className="text-xs text-ink-light">
                Candidates can't enter before the start time, and every running attempt is stopped at the end time. Leave both
                empty to open the assessment immediately. Times are in your local time zone.
              </p>

              {error && <p className="text-xs font-semibold text-red">{error}</p>}

              <div className="flex gap-2">
                <button
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold uppercase tracking-wide disabled:cursor-not-allowed disabled:opacity-40 button-brutal border-2 border-ink bg-red text-cream hover:bg-ink "
                  type="submit"
                  disabled={loading || loadingSequences || !sequenceId || !aptSetId}
                >
                  Create assessment
                </button>
                <button
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold uppercase tracking-wide disabled:cursor-not-allowed disabled:opacity-40 transition-colors duration-150 border-2 border-transparent bg-transparent text-ink-light hover:text-ink "
                  type="button"
                  onClick={() => {
                    navigate("/recruiter/assessments");
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

// One slot per question. The first half have no AI help, the rest do. Each seeded slot can be swapped for the
// recruiter's own question; a slot the sequence has no seeded question for must be written by the recruiter.
function QuestionSlots({ questions, count, customs, setCustoms, followUpCounts, setFollowUpCounts }) {
  const slots = buildSlots(questions, count);
  const noAi = Math.ceil(count / 2);
  const own = slots.filter((slot, i) => customs[i] || !slot.prompt).length;
  const set = (i, patch) => setCustoms((c) => ({ ...c, [i]: { prompt: "", guidance: "", ...c[i], ...patch } }));
  const clear = (i) =>
    setCustoms((c) => Object.fromEntries(Object.entries(c).filter(([slot]) => Number(slot) !== i)));

  const setFollowUps = (i, n) => setFollowUpCounts((c) => ({ ...c, [i]: n }));
  const setAllFollowUps = (n) => setFollowUpCounts(Object.fromEntries(Array.from({ length: count }, (_, i) => [i, n])));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-dashed border-blue/50 bg-blue/5 px-3 py-2">
        <span className="text-xs text-ink-light">
          <b className="uppercase tracking-wide text-blue">AI follow-ups:</b> choose 1-4 for each question below, or leave it at none.
        </span>
        <label className="flex items-center gap-2 text-xs text-ink-light">
          Set all to
          <select className={inputClass + " !w-auto !py-1 !text-xs"} value="" onChange={(e) => e.target.value !== "" && setAllFollowUps(Number(e.target.value))}>
            <option value="">…</option>
            {[0, 1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>{n === 0 ? "None" : n}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-light">Questions ({count})</span>
        <span className="font-mono text-xs text-ink-light">
          {count - own} seeded &middot; {own} your own
        </span>
      </div>
      <ol className="space-y-2">
        {slots.map((q, i) => {
          const required = !q.prompt; // nothing seeded for this slot
          const custom = customs[i] ?? (required ? { prompt: "", guidance: "" } : null);
          return (
            <li key={i} className="space-y-2">
              {(i === 0 || i === noAi) && (
                <p
                  className={`border-b-2 pt-2 pb-1 font-mono text-xs font-bold uppercase tracking-widest ${
                    q.aiAllowed ? "border-blue text-blue" : "border-red text-red"
                  }`}
                >
                  {q.aiAllowed
                    ? `Part 2 \u00b7 With AI help (Q${noAi + 1}\u2013Q${count})`
                    : `Part 1 \u00b7 Without AI help (Q1\u2013Q${noAi})`}
                </p>
              )}
              <div className={`space-y-2 border-2 px-3 py-2 ${custom ? "border-blue bg-blue/5" : "border-ink/20"}`}>
                <div className="flex items-start gap-3">
                  <span className="font-mono text-xs font-bold text-ink-light">Q{i + 1}</span>
                  <p className={`min-w-0 flex-1 text-xs ${custom ? "text-ink-light" : "text-ink"} ${custom && !required ? "line-through" : ""}`}>
                    <span className="line-clamp-3 whitespace-pre-wrap">
                      {required ? "No seeded question for this slot. Write your own." : q.prompt}
                    </span>
                  </p>
                  {!required && (
                    <button
                      type="button"
                      onClick={() => (customs[i] ? clear(i) : set(i, {}))}
                      className="shrink-0 font-mono text-[11px] font-bold uppercase tracking-widest text-ink hover:text-red hover:underline"
                    >
                      {customs[i] ? "Use seeded" : "Replace"}
                    </button>
                  )}
                </div>
                <label className="flex items-center gap-2 text-xs text-ink-light">
                  AI follow-ups after Q{i + 1}
                  <select
                    className={inputClass + " !w-auto !py-1 !text-xs"}
                    value={followUpCounts[i] ?? 0}
                    onChange={(e) => setFollowUps(i, Number(e.target.value))}
                    aria-label={`Follow-ups after question ${i + 1}`}
                  >
                    {[0, 1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>{n === 0 ? "None" : n}</option>
                    ))}
                  </select>
                </label>
                {custom && (
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={custom.prompt}
                      onChange={(e) => set(i, { prompt: e.target.value })}
                      placeholder={`Your question for Q${i + 1} (${q.aiAllowed ? "AI help enabled" : "no AI help"})`}
                      className={inputClass}
                    />
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={custom.guidance}
                      onChange={(e) => set(i, { guidance: e.target.value })}
                      placeholder="Optional: what a strong answer covers (only you and the scorer see this)"
                      className={inputClass}
                    />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}