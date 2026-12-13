import { useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { api, downloadFile } from "../../api.js";

// Candidate, answered, no-AI score, with-AI score, total, status, response link.
const ROW_GRID = "grid grid-cols-[1fr_auto_auto_auto_auto_auto_5rem]";
const fmtScore = (part) => (!part || part.score == null ? "\u2014" : `${part.score}/${part.maxScore}`);

// Part labels follow the assessment's own split (it is no longer always 5 + 5).
const partLabels = (breakdown) => {
  const a = breakdown?.aptitude?.total ?? 0;
  const n = breakdown?.noAi?.total ?? 0;
  const m = breakdown?.ai?.total ?? 0;
  return {
    aptitude: a ? `Aptitude (Q1\u2013Q${a})` : "Aptitude (none)",
    noAi: `Without AI (Q${a + 1}\u2013Q${a + n})`,
    ai: m ? `With AI (Q${a + n + 1}\u2013Q${a + n + m})` : "With AI (none)",
  };
};

const PAGE_SIZE = 50; // the server sends one page at a time
const STATUS_LABELS = { complete: "Complete", in_progress: "In progress", expired: "Time expired" };

export default function AssessmentResult() {
  const { user, onLogout } = useOutletContext();
  const { id } = useParams();
  const navigate = useNavigate();
  const [assessment, setAssessment] = useState(null);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show the loading state for each page
    setLoading(true);
    api(`/assessments/${id}/results?page=${page}&limit=${PAGE_SIZE}`)
      .then((data) => {
        setAssessment(data.assessment);
        setRows(data.results);
        setTotal(data.total);
        setPages(data.pages);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, page]);

  const onBack = () => navigate("/recruiter/assessments");

  async function downloadCsv(kind = "results") {
    setDownloading(kind);
    setError("");
    const file = { results: "results", "ai-interactions": "ai-interactions", coding: "coding" }[kind];
    try {
      await downloadFile(`/assessments/${id}/${file}.csv`, `${file}-${assessment?.token ?? id}.csv`);
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  }
  const onHome = () => navigate("/");

  return (
    <div className="min-h-screen">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8">
        <div className="flex items-center justify-between border-b-2 border-ink px-1 py-4 sm:px-0">
          <div className="flex items-baseline gap-3">
            <button type="button" onClick={onHome} className="transition-opacity hover:opacity-70">
              <span className="flex items-center gap-2 font-display text-base uppercase tracking-tight text-ink">
                <span className="inline-block h-2.5 w-2.5 shrink-0 border-2 border-ink bg-red" />
                idolHire
              </span>
            </button>
            <span className="hidden font-mono text-xs uppercase tracking-widest text-ink-light sm:inline">
              Recruiter
            </span>
          </div>
          <div className="flex items-center gap-3">
            {user?.email && (
              <span className="hidden max-w-[14rem] truncate font-mono text-xs text-ink-light sm:inline">
                {user.email}
              </span>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="button-brutal border-2 border-ink bg-cream-light px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream"
              >
                Log out
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 py-10">
          <div className="space-y-2">
            <button
              type="button"
              onClick={onBack}
              className="font-mono text-xs uppercase tracking-widest text-ink-light transition-colors hover:text-red"
            >
              &larr; Assessments
            </button>
            <h1 className="font-display text-3xl uppercase tracking-tight text-ink sm:text-4xl">Results</h1>
            <p className="font-mono text-sm text-ink-light">
              Token {assessment?.token ?? "—"} · {assessment ? `${assessment.durationMinutes} min` : "—"}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {[
              ["results", "Results (CSV)", true],
              ["ai-interactions", "AI interactions (CSV)", true],
              ["coding", "Coding data (CSV)", assessment?.typeOfInterview === "SDE"],
            ]
              .filter(([, , show]) => show)
              .map(([kind, label], i) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => downloadCsv(kind)}
                  disabled={!!downloading || loading || total === 0}
                  className={`button-brutal border-[3px] border-ink px-5 py-2.5 text-xs font-bold uppercase tracking-wide hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-40 ${i === 0 ? "bg-red text-cream" : "bg-cream-light text-ink"}`}
                >
                  {downloading === kind ? "Preparing..." : label}
                </button>
              ))}
          </div>
        </div>

        <div className="overflow-hidden border-[3px] border-ink bg-cream-light shadow-hard-lg">
          <div className={`${ROW_GRID} gap-4 border-b-2 border-ink bg-cream-dark px-6 py-3 font-mono text-xs uppercase tracking-widest text-ink-light`}>
            <span>Candidate</span>
            <span>Answered</span>
            <span>No AI</span>
            <span>With AI</span>
            <span>Total</span>
            <span>Status</span>
            <span>Response</span>
          </div>
          {loading && <p className="px-6 py-4 text-sm text-ink-light">Loading...</p>}
          {error && <p className="px-6 py-4 text-sm font-semibold text-red">{error}</p>}
          {!loading && !error && rows.length === 0 && (
            <p className="px-6 py-4 text-sm text-ink-light">No candidates have started this assessment yet.</p>
          )}
          {rows.map((row) => (
            <ResultRow key={row.id} assessmentId={id} row={row} />
          ))}
          {pages > 1 && (
            <div className="flex items-center justify-between gap-4 border-t-2 border-ink bg-cream-dark px-6 py-3 font-mono text-xs uppercase tracking-widest text-ink-light">
              <span>
                {(page - 1) * PAGE_SIZE + 1}&ndash;{Math.min(page * PAGE_SIZE, total)} of {total}
              </span>
              <span className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={loading || page <= 1}
                  className="border-2 border-ink px-3 py-1 font-bold text-ink hover:bg-ink hover:text-cream-light disabled:opacity-40"
                >
                  Prev
                </button>
                <span>
                  Page {page} / {pages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(pages, p + 1))}
                  disabled={loading || page >= pages}
                  className="border-2 border-ink px-3 py-1 font-bold text-ink hover:bg-ink hover:text-cream-light disabled:opacity-40"
                >
                  Next
                </button>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// One candidate row. "View" fetches their written answers and Helper chat, stage by stage.
function ResultRow({ assessmentId, row }) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");

  function toggle() {
    const next = !open;
    setOpen(next);
    // Fetch on every open: an in-progress attempt can change between looks.
    if (next) {
      setError("");
      api(`/assessments/${assessmentId}/results/${row.id}`)
        .then(setDetail)
        .catch((err) => setError(err.message));
    }
  }

  return (
    <div className="border-b-2 border-ink/15 last:border-b-0">
      <div className={`${ROW_GRID} items-center gap-4 px-6 py-4`}>
        <span className="truncate text-sm">{row.email}</span>
        <span className="font-mono text-sm">{row.answered}/{row.total}</span>
        <span className="font-mono text-sm text-red">{fmtScore(row.breakdown?.noAi)}</span>
        <span className="font-mono text-sm text-blue">{fmtScore(row.breakdown?.ai)}</span>
        <span className="font-mono text-sm">{row.score == null ? "\u2014" : `${row.score}/${row.maxScore}`}</span>
        <span className="text-sm font-bold uppercase tracking-wide text-blue">
          {STATUS_LABELS[row.status] ?? row.status}
          {row.flagCount > 0 && (
            <span className="ml-2 border-2 border-red px-1.5 py-0.5 font-mono text-xs text-red" title="Proctoring flags">
              {row.flagCount} flag{row.flagCount > 1 ? "s" : ""}
            </span>
          )}
        </span>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          className="text-left font-mono text-xs uppercase tracking-widest text-ink hover:text-red hover:underline"
        >
          {open ? "Hide" : "View"}
        </button>
      </div>

      {open && (
        <div className="space-y-6 border-t-2 border-ink/15 bg-cream px-6 py-5">
          {error && <p className="text-sm font-semibold text-red">{error}</p>}
          {!error && !detail && <p className="text-sm text-ink-light">Loading...</p>}
          {detail?.attempt.breakdown && (
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ...(detail.attempt.breakdown.aptitude?.total ? [[partLabels(detail.attempt.breakdown).aptitude, detail.attempt.breakdown.aptitude, "border-ink text-ink"]] : []),
                [partLabels(detail.attempt.breakdown).noAi, detail.attempt.breakdown.noAi, "border-red text-red"],
                [partLabels(detail.attempt.breakdown).ai, detail.attempt.breakdown.ai, "border-blue text-blue"],
              ].map(([label, part, tone]) => (
                <div key={label} className={`border-2 bg-cream-light px-4 py-3 ${tone.split(" ")[0]}`}>
                  <p className={`font-mono text-xs font-bold uppercase tracking-widest ${tone.split(" ")[1]}`}>{label}</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-ink">{fmtScore(part)}</p>
                  <p className="font-mono text-xs text-ink-light">
                    {part.answered}/{part.total} answered
                    {part.aiQuestionsUsed > 0 || label.includes("With") ? ` \u00b7 Helper used on ${part.aiQuestionsUsed}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
          {detail?.sessions?.length > 0 && (
            <div className="space-y-2 border-2 border-ink bg-cream-light px-4 py-3 text-sm">
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-ink-light">Login / logout times</p>
              <ul className="space-y-1 font-mono text-xs">
                {detail.sessions.map((s, k) => (
                  <li key={k} className="flex flex-wrap gap-x-4">
                    <span>In: {new Date(s.loggedInAt).toLocaleString()}</span>
                    <span>
                      Out: {s.loggedOutAt ? new Date(s.loggedOutAt).toLocaleString() : "still signed in"}
                      {s.endedBy === "timeout" ? " (went idle)" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {detail?.proctorEvents?.length > 0 && (
            <div className="space-y-2 border-2 border-red bg-cream-light px-4 py-3 text-sm">
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-red">
                Proctoring flags ({detail.proctorEvents.length})
              </p>
              <ul className="max-h-56 space-y-1 overflow-y-auto font-mono text-xs">
                {detail.proctorEvents.map((e, k) => (
                  <li key={k} className="flex flex-wrap gap-x-3">
                    <span className="text-ink-light">{new Date(e.at).toLocaleString()}</span>
                    <span className="font-bold uppercase">{e.type.replace(/_/g, " ")}</span>
                    <span className="text-ink-light">user {e.userId}</span>
                    {e.details && <span>{e.details}</span>}
                    {e.meta && (
                      <span className="basis-full space-y-0.5 border-l-2 border-red pl-2">
                        <span className="block text-ink-light">
                          Already on screen: {e.meta.wasOnScreen ? `yes (${e.meta.source.replace("_", " ")})` : "no"} · Field {e.meta.fieldBefore} → {e.meta.fieldAfter} chars (net {e.meta.netChange >= 0 ? "+" : ""}{e.meta.netChange})
                        </span>
                        <span className="block max-h-24 overflow-y-auto whitespace-pre-wrap break-words bg-cream px-2 py-1">{e.meta.pastedText}</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {detail?.attempt.overallFeedback && (
            <div className="space-y-2 border-2 border-ink/20 bg-cream-light px-4 py-3 text-sm">
              <p className="font-mono text-xs uppercase tracking-widest text-ink-light">Overall feedback</p>
              <p className="whitespace-pre-wrap">{detail.attempt.overallFeedback}</p>
              {detail.attempt.aiSteeringScore != null && (
                <p className="whitespace-pre-wrap text-ink-light">
                  <span className="font-mono text-xs uppercase tracking-widest">
                    Helper use {detail.attempt.aiSteeringScore}/5:
                  </span>{" "}
                  {detail.attempt.aiSteeringRationale}
                </p>
              )}
            </div>
          )}
          {detail?.responses.map((r, i) => (
            <div key={i} className="space-y-3">
              {r.section && r.section !== detail.responses[i - 1]?.section && (
                <h3
                  className={`border-b-2 pb-1 font-mono text-xs font-bold uppercase tracking-widest ${
                    r.section === "aptitude" ? "border-ink text-ink" : r.aiAllowed ? "border-blue text-blue" : "border-red text-red"
                  }`}
                >
                  {r.section === "aptitude"
                    ? `Part 1 \u00b7 Aptitude ${partLabels(detail.attempt.breakdown).aptitude.replace(/^Aptitude /, "")}`
                    : r.aiAllowed
                      ? `Part 3 \u00b7 With AI help ${partLabels(detail.attempt.breakdown).ai.replace(/^With AI /, "")}`
                      : `Part 2 \u00b7 Without AI help ${partLabels(detail.attempt.breakdown).noAi.replace(/^Without AI /, "")}`}
                </h3>
              )}
              <p className="whitespace-pre-wrap text-sm font-semibold">
                <span className="mr-2 font-mono text-xs text-ink-light">
                  Stage {i + 1}
                  {r.axis ? ` \u00b7 ${r.axis}` : ""}
                  {r.custom ? " \u00b7 Custom question" : ""}
                  {r.followUp ? ` \u00b7 AI follow-up ${r.followUp.number} of ${r.followUp.of_total} to main question ${r.followUp.of}` : ""}
                  {r.section ? ` \u00b7 ${r.aiAllowed ? (r.aiUsed ? "AI used" : "AI available, not used") : "No AI"}` : ""}
                </span>
                {r.prompt ?? (r.followUp?.notAsked ? "Not asked: the candidate skipped the question before it." : "The AI had not written this follow-up yet when the test ended.")}
              </p>

              {r.followUp?.asked && (
                <div className="space-y-1.5 border-l-4 border-blue bg-blue/5 px-3 py-2 text-xs">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-mono uppercase tracking-widest text-ink-light">Difficulty the AI chose:</span>
                    <span
                      className={`border-2 px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-widest ${
                        r.followUp.difficulty === "hard" ? "border-red text-red" : r.followUp.difficulty === "easy" ? "border-ink/40 text-ink-light" : "border-blue text-blue"
                      }`}
                    >
                      {r.followUp.difficulty ?? "medium"}
                    </span>
                    {r.followUp.fallback && <span className="font-mono text-ink-light">(standard question: the AI could not write one from the answer)</span>}
                  </p>
                  {r.followUp.reason && (
                    <p className="whitespace-pre-wrap">
                      <span className="mr-1 font-mono uppercase tracking-widest text-ink-light">Why it was asked:</span>
                      {r.followUp.reason}
                    </p>
                  )}
                  {r.followUp.basis && (
                    <p className="whitespace-pre-wrap">
                      <span className="mr-1 font-mono uppercase tracking-widest text-ink-light">The AI's view of the earlier answer:</span>
                      {r.followUp.basis}
                    </p>
                  )}
                </div>
              )}

              {r.options && (
                <ol className="space-y-1.5 text-sm">
                  {r.options.map((option, k) => {
                    const tags = [k === r.correctIndex && "Correct", k === r.pickedIndex && "Picked"].filter(Boolean);
                    return (
                      <li
                        key={k}
                        className={`flex items-center gap-3 border-2 px-3 py-1.5 ${
                          k === r.correctIndex ? "border-blue bg-blue/10" : k === r.pickedIndex ? "border-red/60 bg-red/5" : "border-ink/15"
                        } ${k === r.pickedIndex ? "font-semibold" : ""}`}
                      >
                        <span className="font-mono text-xs text-ink-light">{String.fromCharCode(65 + k)}</span>
                        <span className="whitespace-pre-wrap">{option}</span>
                        {tags.length > 0 && (
                          <span className="ml-auto font-mono text-[10px] uppercase tracking-widest text-ink-light">
                            {tags.join(" \u00b7 ")}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}

              {r.trapClaim && (
                <p className="whitespace-pre-wrap border-l-4 border-blue bg-blue/5 px-3 py-2 text-xs">
                  <span className="mr-1 font-mono uppercase tracking-widest text-ink-light">AI copilot claim:</span>
                  {r.trapClaim}
                </p>
              )}

              {r.guidance && (
                <p className="whitespace-pre-wrap border-2 border-dashed border-ink/30 px-3 py-2 text-xs text-ink-light">
                  <span className="mr-1 font-mono uppercase tracking-widest">Guidance:</span>
                  {r.guidance}
                </p>
              )}

              {r.answer === null ? (
                <p className="font-mono text-xs text-ink-light">{r.skipped ? "Skipped by candidate" : "Not answered"}</p>
              ) : (
                <p className="whitespace-pre-wrap border-2 border-blue/50 bg-blue/5 px-3 py-2 text-sm">{r.answer}</p>
              )}

              {r.coding?.result && (
                <div className="space-y-2 border-2 border-ink/20 bg-cream px-3 py-2">
                  <p className="font-mono text-xs uppercase tracking-widest text-ink-light">
                    Test cases: {r.coding.result.passed}/{r.coding.result.total} passed ({r.coding.result.language}) &middot; {r.coding.sampleCount} sample,{" "}
                    {r.coding.hiddenCount} hidden
                  </p>
                  <ul className="flex flex-wrap gap-1.5">
                    {r.coding.result.cases.map((c) => (
                      <li
                        key={c.index}
                        title={`${c.sample ? "Sample" : "Hidden"} ${c.index + 1}: ${c.verdict.replace("_", " ")}${c.timeMs != null ? `, ${c.timeMs} ms` : ""}`}
                        className={`flex h-7 min-w-7 items-center justify-center border-2 px-1 font-mono text-[11px] font-bold ${
                          c.verdict === "passed" ? "border-blue bg-blue/10 text-blue" : "border-red bg-red/10 text-red"
                        }`}
                      >
                        {c.index + 1}
                      </li>
                    ))}
                  </ul>
                  {r.coding.result.compileError && (
                    <pre className="max-h-32 overflow-auto whitespace-pre-wrap font-mono text-xs text-red">{r.coding.result.compileError}</pre>
                  )}
                </div>
              )}

              {(r.answer !== null || r.skipped) && (
                <p className="whitespace-pre-wrap text-sm">
                  <span className="mr-2 font-mono text-xs uppercase tracking-widest text-ink-light">
                    {r.autoGraded || r.coding ? "Auto score" : "AI score"} {r.score == null ? "not graded" : `${r.score}/${r.maxScore ?? 5}`}
                  </span>
                  {r.rationale}
                </p>
              )}

              {r.helper.length > 0 && (
                <details className="text-sm">
                  <summary className="cursor-pointer font-mono text-xs uppercase tracking-widest text-ink-light hover:text-red">
                    Helper chat ({r.helper.filter((m) => m.role === "candidate").length} questions)
                  </summary>
                  <ul className="mt-2 space-y-2">
                    {r.helper.map((m, j) => (
                      <li
                        key={j}
                        className={`whitespace-pre-wrap border-2 px-3 py-2 ${
                          m.role === "candidate" ? "border-ink/20" : "border-blue/30 bg-blue/5"
                        }`}
                      >
                        <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-light">
                          {m.role === "candidate" ? "Candidate" : "Helper"}
                        </span>
                        {m.content}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}