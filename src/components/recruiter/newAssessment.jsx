import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api.js";
import Logo from "../Logo.jsx";
import { PdfDrop, SubscriptArea } from "./questionFields.jsx";

const inputClass =
  "w-full border border-line bg-cream-light px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-ink-light/50 focus:border-blue focus:ring-2 focus:ring-ink/20";
const interviewInputClass = inputClass + " interview-input";

// Suggested length per interview type. SDE and Non-SDE are now 10 questions (5 without AI, then 5 with AI).
// Phone photos are often over 4 MB: resize to 2000 px before sending.
async function shrink(file) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(img.width, img.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: img.width * scale, height: img.height * scale });
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  return new File([blob], "scan.jpg", { type: "image/jpeg" });
}

const DEFAULT_MINUTES = { SDE: 100, "Non-SDE": 85 }; // includes the aptitude section
const MAX_QUESTIONS = 50;
const CUSTOM = "custom"; // the "Custom PDF" choice: only the recruiter's own questions

// Mirrors the server: the first ceil(n/2) slots have no AI help, the rest do. Seeded questions fill each
// half in order; a slot with no seeded question left has `prompt: undefined` and must be written by the recruiter.
function buildSlots(questions, count) {
  const noAi = Math.ceil(count / 2);
  const poolNo = questions.filter((q) => !q.aiAllowed);
  const poolAi = questions.filter((q) => q.aiAllowed);
  return Array.from({ length: count }, (_, i) => {
    const aiAllowed = i >= noAi;
    const seeded = aiAllowed ? poolAi[i - noAi] : poolNo[i];
    return { aiAllowed, prompt: seeded?.prompt, written: seeded?.written };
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
  // AI follow-ups after each main question: { [slotIndex]: 0-4 }, chosen per question. Only the number is chosen here:
  // the AI writes each follow-up during the test, from what that candidate answered.
  const [followUpCounts, setFollowUpCounts] = useState({});

  // A recruiter's own question sheet: its questions become the written questions, still editable below.
  const [reading, setReading] = useState(false);
  const [uploadNote, setUploadNote] = useState("");
  const [fileName, setFileName] = useState("");
  const [scanned, setScanned] = useState([]); // MCQs read from a scan; they join the aptitude section
  const editScanned = (i, patch) => setScanned((list) => list.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  async function uploadPdf(file) {
    if (!file) return;
    setError("");
    setUploadNote("");
    if (file.type.startsWith("image/")) file = await shrink(file); // faster upload and OCR
    if (file.size > 4 * 1024 * 1024) return setError("That file is larger than 4 MB");
    setReading(true);
    setFileName(file.name);
    try {
      const form = new FormData();
      form.append("file", file);
      const data = await api("/assessments/extract-questions", { method: "POST", body: form });
      const mcqs = data.questions.filter((q) => q.options?.length);
      const written = data.questions.filter((q) => !q.options?.length);
      setScanned((list) => [...list, ...mcqs]);
      if (written.length) {
        const before = sequenceId === CUSTOM ? Object.values(customs) : [];
        const all = [...before, ...written.map((q) => ({ prompt: q.prompt, guidance: q.guidance }))].slice(0, MAX_QUESTIONS);
        setSequenceId(CUSTOM);
        setCustoms(Object.fromEntries(all.map((q, k) => [k, q])));
        setFollowUpCounts({});
        setQuestionCount(String(all.length));
      }
      const cut = data.truncated || written.length > MAX_QUESTIONS;
      setUploadNote(`${mcqs.length} MCQ and ${written.length} descriptive read. Check them below.${cut ? " Some were left out." : ""}`);
    } catch (err) {
      setError(err.message);
      setFileName("");
    } finally {
      setReading(false);
    }
  }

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
    setUploadNote("");
    setFileName("");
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

  const isCustom = sequenceId === CUSTOM;
  const selected = isCustom ? { questions: [] } : sequences.find((s) => s.id === sequenceId);
  const maxCount = MAX_QUESTIONS; // can go beyond the seeded questions by writing your own
  const count = Number(questionCount);
  const countValid = Number.isInteger(count) && count >= 1 && count <= maxCount;

  // Slots the sequence can't fill are always custom; replaced slots are the ones the recruiter chose.
  const slots = countValid ? buildSlots(selected?.questions ?? [], count) : [];
  const customQuestions = slots.flatMap((slot, i) => {
    const c = customs[i] ?? (slot.prompt ? null : { prompt: "", guidance: "" });
    return c ? [{ index: i, prompt: c.prompt.trim(), guidance: (c.guidance ?? "").trim() || undefined }] : [];
  });
  // How many follow-ups each main question gets. Coding and multiple-choice questions get none: the server refuses them.
  // (An examiner's own replacement is always a written question.)
  const isWritten = (slot, i) => Boolean(customs[i]) || slot.written !== false;
  const counts = slots.map((slot, i) => (isWritten(slot, i) ? followUpCounts[i] ?? 0 : 0));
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
  const aptCountValid = Number.isInteger(Number(aptCount)) && Number(aptCount) >= 0 && Number(aptCount) + scanned.length >= 1;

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
      return setError("Pick an aptitude question set and at least one aptitude question.");
    }
    if (scanned.some((q) => q.correctIndex === null)) {
      setLoading(false);
      return setError("Choose the correct answer for every scanned MCQ.");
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
          customAptitude: scanned.map(({ prompt, options, correctIndex }) => ({ prompt, options, correctIndex })),
          startsAt: startsAt ? new Date(startsAt).toISOString() : undefined,
          endsAt: endsAt ? new Date(endsAt).toISOString() : undefined,
          customQuestions: customQuestions.length ? customQuestions : undefined,
          followUpCounts: wantsFollowUps ? counts : undefined,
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
        <div className="flex items-center justify-between border-b border-line px-4 py-4 sm:px-8">
          <div className="flex items-baseline gap-3">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="transition-opacity hover:opacity-70"
            >
              <Logo className="text-base" />
            </button>
            <span className="hidden text-xs text-ink-light sm:inline">
              Recruiter
            </span>
          </div>
        </div>

        <div className="mt-8">
          <div className={`mx-auto space-y-5 border border-line bg-cream-light p-6 shadow-hard max-w-3xl`}>
            <h2 className="font-display text-lg text-ink">New assessment</h2>
            <form className="space-y-4" onSubmit={createAssessment}>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-ink-light">Type Of Interview?</span>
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
              <div className="space-y-1 border border-dashed border-ink/40 bg-cream px-3 py-2 text-xs">
                <p className="font-bold text-ink">Interview flow</p>
                <p className="text-ink-light">
                  <span className="font-bold text-ink">1. Aptitude</span> (multiple choice, auto-graded).{" "}
                  <span className="font-bold text-red">2. Without AI help</span> (first half of the written questions, Helper locked on the server).{" "}
                  <span className="font-bold text-blue">3. With AI help</span> (second half, Helper enabled and tracked).
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="col-span-2 block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-light">Aptitude question set</span>
                  <select className={inputClass} required value={aptSetId} onChange={(e) => setAptSetId(e.target.value)} disabled={aptSets.length === 0}>
                    {aptSets.length === 0 && <option value="">No aptitude sets available (run npm run seed)</option>}
                    {aptSets.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-light">Aptitude questions</span>
                  <input className={inputClass} type="number" min="0" required value={aptCount} onChange={(e) => setAptCount(e.target.value)} placeholder="e.g. 10" />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-ink-light">Question sequence</span>
                <select
                  className={inputClass}
                  required
                  value={sequenceId}
                  onChange={(e) => {
                    setSequenceId(e.target.value);
                    setCustoms({});
                    setFollowUpCounts({});
                    setUploadNote("");
                    setFileName("");
                    const next = sequences.find((x) => x.id === e.target.value);
                    if (e.target.value === CUSTOM) setQuestionCount(""); // filled in by the PDF
                    if (next?.questions) {
                      setQuestionCount(String(Math.min(MAX_QUESTIONS, next.questions.length)));
                    }
                  }}
                  disabled={loadingSequences}
                >
                  {sequences.length === 0 && (
                    <option value="">{loadingSequences ? "Loading…" : "No 5 + 5 sequences available (run npm run seed)"}</option>
                  )}
                  {sequences.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                  {!loadingSequences && <option value={CUSTOM}>Custom PDF (your own questions)</option>}
                </select>
              </label>

              <PdfDrop file={fileName} reading={reading} note={uploadNote} onFile={uploadPdf} />
              {scanned.map((q, i) => (
                <div key={i} className="space-y-1 border border-line p-3 text-sm">
                  <textarea className={inputClass} value={q.prompt} onChange={(e) => editScanned(i, { prompt: e.target.value })} />
                  {q.options.map((o, k) => (
                    <label key={k} className="flex items-center gap-2">
                      <input type="radio" name={`scan-${i}`} checked={q.correctIndex === k} onChange={() => editScanned(i, { correctIndex: k })} />
                      <input className={inputClass} value={o} onChange={(e) => editScanned(i, { options: q.options.map((x, n) => (n === k ? e.target.value : x)) })} />
                    </label>
                  ))}
                  <button type="button" className="text-xs text-red" onClick={() => setScanned((list) => list.filter((_, j) => j !== i))}>Remove</button>
                </div>
              ))}

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-ink-light">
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

              {wantsFollowUps && (
                <p className="font-mono text-xs text-ink-light">
                  {count} main + up to {totalQuestions - count} follow-ups = <b className="text-ink">{totalQuestions} questions</b> for each candidate (plus aptitude). The AI writes each follow-up during the test from the candidate's answer.
                </p>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-ink-light">Duration (minutes)</span>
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
                    <span className="text-xs font-semibold text-ink-light">{label}</span>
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
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40 button-brutal border border-line bg-ink text-cream hover:bg-ink-light "
                  type="submit"
                  disabled={loading || reading || loadingSequences || !sequenceId || !aptSetId}
                >
                  Create assessment
                </button>
                <button
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40 transition-colors duration-150 border border-transparent bg-transparent text-ink-light hover:text-ink "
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
// The numbered strip is a map of the test: pressing a number opens that question.
function QuestionSlots({ questions, count, customs, setCustoms, followUpCounts, setFollowUpCounts }) {
  const slots = buildSlots(questions, count);
  const noAi = Math.ceil(count / 2);
  const own = slots.filter((slot, i) => customs[i] || !slot.prompt).length;
  const set = (i, patch) => setCustoms((c) => ({ ...c, [i]: { prompt: "", guidance: "", ...c[i], ...patch } }));
  const clear = (i) =>
    setCustoms((c) => Object.fromEntries(Object.entries(c).filter(([slot]) => Number(slot) !== i)));

  const setFollowUps = (i, n) => setFollowUpCounts((c) => ({ ...c, [i]: n }));
  const setAllFollowUps = (n) => setFollowUpCounts(Object.fromEntries(Array.from({ length: count }, (_, i) => [i, n])));

  const [open, setOpen] = useState(null);
  function jump(i) {
    setOpen(i);
    document.getElementById(`q-${i}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <div className="space-y-4">
      <div className="map space-y-3 border border-line p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-display text-base text-ink">{count} questions</span>
          <span className="text-xs text-ink-light">
            {count - own} seeded &middot; {own} your own
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {slots.map((q, i) => (
            <button
              key={i}
              type="button"
              onClick={() => jump(i)}
              aria-label={`Open question ${i + 1}`}
              aria-current={open === i}
              className={`map-chip ${q.aiAllowed ? "map-ai" : "map-noai"}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-light">
          <span>AI follow-ups are written live from each candidate&apos;s answer.</span>
          <span className="flex items-center gap-2">
            Set all to
            <Stepper label="Set all follow-ups" onChange={setAllFollowUps} />
          </span>
        </div>
      </div>

      <ol className="space-y-2.5">
        {slots.map((q, i) => {
          const required = !q.prompt; // nothing seeded for this slot
          const custom = customs[i] ?? (required ? { prompt: "", guidance: "" } : null);
          const written = Boolean(custom) || q.written !== false; // only written questions get follow-ups
          const expanded = open === i || Boolean(custom && !custom.prompt);
          const text = custom ? custom.prompt || "No question written yet." : q.prompt;
          return (
            <li key={i} id={`q-${i}`} className="space-y-2.5">
              {(i === 0 || i === noAi) && (
                <p className={`part ${q.aiAllowed ? "part-ai" : "part-noai"}`}>
                  <span className="font-display text-sm">{q.aiAllowed ? "Part 2 \u00b7 With AI help" : "Part 1 \u00b7 Without AI help"}</span>
                  <span className="text-xs">{q.aiAllowed ? `Q${noAi + 1}\u2013Q${count}` : `Q1\u2013Q${noAi}`}</span>
                </p>
              )}
              <div className={`qcard border ${expanded ? "border-blue" : "border-ink/15"}`}>
                <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : i)} className="flex w-full items-start gap-3 px-3 py-3 text-left">
                  <span className={`map-chip shrink-0 ${q.aiAllowed ? "map-ai" : "map-noai"}`}>{i + 1}</span>
                  <span className={`min-w-0 flex-1 whitespace-pre-wrap text-sm ${expanded && !custom ? "" : "line-clamp-2"}`}>{text}</span>
                  {custom && <span className="pill shrink-0">Yours</span>}
                </button>
                {expanded && (
                  <div className="swap space-y-3 border-t border-ink/10 px-3 py-3">
                    {custom && (
                      <div className="space-y-3">
                        <SubscriptArea
                          rows={3}
                          maxLength={2000}
                          value={custom.prompt}
                          onChange={(v) => set(i, { prompt: v })}
                          label={`Question ${i + 1}`}
                          placeholder={`Your question for Q${i + 1} (${q.aiAllowed ? "AI help enabled" : "no AI help"})`}
                          className={inputClass}
                        />
                        <SubscriptArea
                          rows={3}
                          maxLength={2000}
                          value={custom.guidance ?? ""}
                          onChange={(v) => set(i, { guidance: v })}
                          label={`Guidance for question ${i + 1}`}
                          placeholder="Optional: what a strong answer covers (only you and the scorer see this)"
                          className={inputClass}
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-light">
                      <span className="flex flex-wrap items-center gap-2">
                        AI follow-ups
                        <Stepper label={`Follow-ups after question ${i + 1}`} value={written ? followUpCounts[i] ?? 0 : 0} disabled={!written} onChange={(n) => setFollowUps(i, n)} />
                        {!written && <span>(coding and multiple-choice questions get none)</span>}
                      </span>
                      {!required && (
                        <button type="button" onClick={() => (customs[i] ? clear(i) : set(i, {}))} className="key !px-3">
                          {customs[i] ? "Use seeded" : "Replace"}
                        </button>
                      )}
                    </div>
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

// 0 to 4 as a row of buttons.
function Stepper({ label, value, disabled, onChange }) {
  return (
    <span role="group" aria-label={label} className="stepper">
      {[0, 1, 2, 3, 4].map((n) => (
        <button key={n} type="button" disabled={disabled} aria-pressed={value === n} onClick={() => onChange(n)}>
          {n}
        </button>
      ))}
    </span>
  );
}
