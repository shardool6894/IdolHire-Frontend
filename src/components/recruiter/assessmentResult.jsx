import { useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { api, downloadFile } from "../../api.js";
import Logo from "../Logo.jsx";
import Slides from "./Slides.jsx";
import Panel from "./Panel.jsx";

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
const percent = (score, max) => (score == null || !max ? null : Math.round((score / max) * 100));

// Headline numbers for the candidates on screen.
function Summary({ rows, total, paged }) {
  const scored = rows.map((r) => percent(r.score, r.maxScore)).filter((n) => n != null);
  const tiles = [
    ["Candidates", total],
    [paged ? "Completed on this page" : "Completed", rows.filter((r) => r.status === "complete").length],
    [paged ? "Average on this page" : "Average score", scored.length ? `${Math.round(scored.reduce((a, b) => a + b, 0) / scored.length)}%` : "\u2014"],
    [paged ? "Flagged on this page" : "Flagged", rows.filter((r) => r.flagCount > 0).length],
  ];
  return (
    <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {tiles.map(([label, value], i) => (
        <div key={label} className={`tile tile-${i} border border-line px-4 py-3`}>
          <dt className="text-xs text-ink-light">{label}</dt>
          <dd className="font-display text-3xl text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Meter({ label, part, tone }) {
  return (
    <span className="block min-w-0">
      <span className="flex justify-between gap-2 text-xs text-ink-light">
        {label} <b className="text-ink">{fmtScore(part)}</b>
      </span>
      <span className="meter">
        <i className={tone} style={{ width: `${percent(part?.score, part?.maxScore) ?? 0}%` }} />
      </span>
    </span>
  );
}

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
        <div className="flex items-center justify-between border-b border-line px-1 py-4 sm:px-0">
          <div className="flex items-baseline gap-3">
            <button type="button" onClick={onHome} className="transition-opacity hover:opacity-70">
              <Logo className="text-base" />
            </button>
            <span className="hidden text-xs text-ink-light sm:inline">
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
                className="button-brutal border border-line bg-cream-light px-3 py-1.5 text-xs font-bold text-ink hover:bg-ink hover:text-cream"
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
              className="text-xs text-ink-light transition-colors hover:text-ink"
            >
              &larr; Assessments
            </button>
            <h1 className="font-display text-3xl text-ink sm:text-4xl">Results</h1>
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
                  className={`button-brutal border border-line px-5 py-2.5 text-xs font-bold hover:bg-ink-light hover:text-cream disabled:cursor-not-allowed disabled:opacity-40 ${i === 0 ? "bg-ink text-cream" : "bg-cream-light text-ink"}`}
                >
                  {downloading === kind ? "Preparing..." : label}
                </button>
              ))}
          </div>
        </div>

        {!loading && !error && rows.length > 0 && <Summary rows={rows} total={total} paged={pages > 1} />}

        <div className="space-y-3">
          {loading && <p className="text-sm text-ink-light">Loading...</p>}
          {error && <p className="text-sm font-semibold text-red">{error}</p>}
          {!loading && !error && rows.length === 0 && (
            <p className="border border-dashed border-line px-6 py-8 text-center text-sm text-ink-light">No candidates have started this assessment yet.</p>
          )}
          {rows.map((row) => (
            <ResultRow key={row.id} assessmentId={id} row={row} />
          ))}
          {pages > 1 && (
            <div className="flex items-center justify-between gap-4 py-2 text-xs text-ink-light">
              <span>
                {(page - 1) * PAGE_SIZE + 1}&ndash;{Math.min(page * PAGE_SIZE, total)} of {total}
              </span>
              <span className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={loading || page <= 1}
                  className="border border-line px-3 py-1 font-bold text-ink hover:bg-ink hover:text-cream-light disabled:opacity-40"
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
                  className="border border-line px-3 py-1 font-bold text-ink hover:bg-ink hover:text-cream-light disabled:opacity-40"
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
  const [slide, setSlide] = useState(0);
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
    <div className="space-y-3">
      <div className={`qcard border ${open ? "border-blue" : "border-ink/15"}`}>
      <button type="button" onClick={toggle} aria-expanded={open} className="grid w-full gap-4 px-4 py-4 text-left sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,14rem)_auto] sm:items-center sm:px-5">
        <span className="ring" style={{ "--fill": `${percent(row.score, row.maxScore) ?? 0}%` }}>
          <span>{percent(row.score, row.maxScore) == null ? "\u2014" : `${percent(row.score, row.maxScore)}%`}</span>
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink">{row.email}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-light">
            <span className="pill">{STATUS_LABELS[row.status] ?? row.status}</span>
            <span>{row.answered}/{row.total} answered</span>
            <span>Total {row.score == null ? "\u2014" : `${row.score}/${row.maxScore}`}</span>
            {row.flagCount > 0 && (
              <span className="pill pill-red" title="Proctoring flags">
                {row.flagCount} flag{row.flagCount > 1 ? "s" : ""}
              </span>
            )}
          </span>
        </span>
        <span className="space-y-2">
          <Meter label="No AI" part={row.breakdown?.noAi} tone="bar-noai" />
          <Meter label="With AI" part={row.breakdown?.ai} tone="bar-ai" />
        </span>
        <span className="key !px-3 !py-1.5 text-center">{open ? "Hide" : "View"}</span>
      </button>
      </div>

      {open && (
        <div className="swap space-y-5">
          {error && <p className="text-sm font-semibold text-red">{error}</p>}
          {!error && !detail && <p className="text-sm text-ink-light">Loading...</p>}
          {detail && (
          <Panel title="Overview" note="Scores, sign-ins and flags">
          {detail.attempt.breakdown && (
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ...(detail.attempt.breakdown.aptitude?.total ? [[partLabels(detail.attempt.breakdown).aptitude, detail.attempt.breakdown.aptitude, "border-line text-ink"]] : []),
                [partLabels(detail.attempt.breakdown).noAi, detail.attempt.breakdown.noAi, "border-red text-red"],
                [partLabels(detail.attempt.breakdown).ai, detail.attempt.breakdown.ai, "border-blue text-blue"],
              ].map(([label, part, tone]) => (
                <div key={label} className={`border bg-cream-light px-4 py-3 ${tone.split(" ")[0]}`}>
                  <p className={`text-xs font-bold ${tone.split(" ")[1]}`}>{label}</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-ink">{fmtScore(part)}</p>
                  <p className="font-mono text-xs text-ink-light">
                    {part.answered}/{part.total} answered
                    {part.aiQuestionsUsed > 0 || label.startsWith("With AI") ? ` \u00b7 Helper used on ${part.aiQuestionsUsed}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
          {detail?.sessions?.length > 0 && (
            <div className="space-y-2 border border-line bg-cream-light px-4 py-3 text-sm">
              <p className="text-xs font-bold text-ink-light">Login / logout times</p>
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
            <div className="space-y-2 border border-red bg-cream-light px-4 py-3 text-sm">
              <p className="text-xs font-bold text-red">
                Proctoring flags ({detail.proctorEvents.length})
              </p>
              <ul className="max-h-56 space-y-1 overflow-y-auto font-mono text-xs">
                {detail.proctorEvents.map((e, k) => (
                  <li key={k} className="flex flex-wrap gap-x-3">
                    <span className="text-ink-light">{new Date(e.at).toLocaleString()}</span>
                    <span className="font-bold ">{e.type.replace(/_/g, " ")}</span>
                    <span className="text-ink-light">user {e.userId}</span>
                    {e.details && <span>{e.details}</span>}
                    {e.meta && (
                      <span className="basis-full space-y-0.5 border-l border-red pl-2">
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
          {detail.attempt.aiSteeringScore != null && (
            <p className="whitespace-pre-wrap border border-ink/20 bg-cream-light px-4 py-3 text-sm text-ink-light">
              <span className="text-xs">Helper use {detail.attempt.aiSteeringScore}/5:</span> {detail.attempt.aiSteeringRationale}
            </p>
          )}
          </Panel>
          )}
          {detail?.responses.length > 0 && (
          <section aria-label="Questions" className="floating space-y-3 border border-ink/15 p-4">
          <h3 className="font-display text-base text-ink">Questions</h3>
          <Slides at={slide} onChange={setSlide} tones={detail.responses.map((r) => (r.section === "aptitude" ? "map-plain" : r.aiAllowed ? "map-ai" : "map-noai"))}>
          {detail.responses.map((r, i) => (
            <div key={i} className="answer space-y-3 border border-ink/15 p-4">
              {r.section && (
                <h3
                  className={`border-b pb-1 text-xs font-bold ${
                    r.section === "aptitude" ? "border-line text-ink" : r.aiAllowed ? "border-blue text-blue" : "border-red text-red"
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
                <span className="mb-1 block text-xs font-normal text-ink-light">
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
                    <span className="text-ink-light">Difficulty the AI chose:</span>
                    <span
                      className={`border px-1.5 py-0.5 text-[11px] font-bold ${
                        r.followUp.difficulty === "hard" ? "border-red text-red" : r.followUp.difficulty === "easy" ? "border-ink/40 text-ink-light" : "border-blue text-blue"
                      }`}
                    >
                      {r.followUp.difficulty ?? "medium"}
                    </span>
                    {r.followUp.fallback && <span className="font-mono text-ink-light">(standard question: the AI could not write one from the answer)</span>}
                  </p>
                  {r.followUp.reason && (
                    <p className="whitespace-pre-wrap">
                      <span className="mr-1 text-ink-light">Why it was asked:</span>
                      {r.followUp.reason}
                    </p>
                  )}
                  {r.followUp.basis && (
                    <p className="whitespace-pre-wrap">
                      <span className="mr-1 text-ink-light">The AI's view of the earlier answer:</span>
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
                        className={`flex items-center gap-3 border px-3 py-1.5 ${
                          k === r.correctIndex ? "border-blue bg-blue/10" : k === r.pickedIndex ? "border-red/60 bg-red/5" : "border-ink/15"
                        } ${k === r.pickedIndex ? "font-semibold" : ""}`}
                      >
                        <span className="font-mono text-xs text-ink-light">{String.fromCharCode(65 + k)}</span>
                        <span className="whitespace-pre-wrap">{option}</span>
                        {tags.length > 0 && (
                          <span className="ml-auto text-[10px] text-ink-light">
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
                  <span className="mr-1 text-ink-light">AI copilot claim:</span>
                  {r.trapClaim}
                </p>
              )}

              {r.guidance && (
                <p className="whitespace-pre-wrap border border-dashed border-ink/30 px-3 py-2 text-xs text-ink-light">
                  <span className="mr-1 ">Guidance:</span>
                  {r.guidance}
                </p>
              )}

              {r.answer === null ? (
                <div className="empty">
                  <b className="font-display text-base text-ink">{r.skipped ? "Skipped by candidate" : "Not answered"}</b>
                  <span>{detail.attempt.submittedAt ? `0 of ${r.maxScore ?? 5} points` : "The test is still running"}</span>
                </div>
              ) : (
                <p className="whitespace-pre-wrap border border-blue/50 bg-blue/5 px-3 py-2 text-sm">{r.answer}</p>
              )}

              {r.coding?.result && (
                <div className="space-y-2 border border-ink/20 bg-cream px-3 py-2">
                  <p className="text-xs text-ink-light">
                    Test cases: {r.coding.result.passed}/{r.coding.result.total} passed ({r.coding.result.language}) &middot; {r.coding.sampleCount} sample,{" "}
                    {r.coding.hiddenCount} hidden
                  </p>
                  <ul className="flex flex-wrap gap-1.5">
                    {r.coding.result.cases.map((c) => (
                      <li
                        key={c.index}
                        title={`${c.sample ? "Sample" : "Hidden"} ${c.index + 1}: ${c.verdict.replace("_", " ")}${c.timeMs != null ? `, ${c.timeMs} ms` : ""}`}
                        className={`flex h-7 min-w-7 items-center justify-center border px-1 font-mono text-[11px] font-bold ${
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
                  <span className="mr-2 text-xs text-ink-light">
                    {r.autoGraded || r.coding ? "Auto score" : "AI score"} {r.score == null ? "not graded" : `${r.score}/${r.maxScore ?? 5}`}
                  </span>
                  {r.rationale}
                </p>
              )}

              {r.helper.length > 0 && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-xs text-ink-light hover:text-ink">
                    Helper chat ({r.helper.filter((m) => m.role === "candidate").length} questions)
                  </summary>
                  <ul className="mt-2 space-y-2">
                    {r.helper.map((m, j) => (
                      <li
                        key={j}
                        className={`whitespace-pre-wrap border px-3 py-2 ${
                          m.role === "candidate" ? "border-ink/20" : "border-blue/30 bg-blue/5"
                        }`}
                      >
                        <span className="mb-1 block text-[10px] text-ink-light">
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
          </Slides>
          </section>
          )}
        </div>
      )}
    </div>
  );
}