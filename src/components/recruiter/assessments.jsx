import { useCallback, useEffect, useState } from "react";
import { useNavigate, useOutletContext, Link } from "react-router-dom";
import { api } from "../../api.js";
import CandidateSearch from "./CandidateSearch.jsx";
import CandidateProfileModal from "./CandidateProfileModal.jsx";

export default function AssessmentsUI() {
  const { user, onLogout } = useOutletContext();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // The candidate whose profile panel is open (picked from the search box).
  const [candidateId, setCandidateId] = useState(null);
  const closeCandidate = useCallback(() => setCandidateId(null), []);

  useEffect(() => {
    api("/assessments")
      .then((data) => setAssessments(data.assessments))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  // Closing stops new candidates joining with the token; attempts already running continue.
  async function toggleStatus(assessment) {
    const next = assessment.status === "OPEN" ? "CLOSED" : "OPEN";
    setError("");
    try {
      const data = await api(`/assessments/${assessment.id}`, { method: "PATCH", body: { status: next } });
      setAssessments((list) => list.map((a) => (a.id === assessment.id ? data.assessment : a)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function copyToken(token) {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(token);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8">
        <div className="flex items-center justify-between border-b-2 border-ink px-1 py-4 sm:px-0">
          <div className="flex items-baseline gap-3">
            <button type="button" onClick={() => navigate("/")} className="transition-opacity hover:opacity-70">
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

        <div className="flex flex-wrap items-center gap-4 py-10">
          <h1 className="font-display text-3xl uppercase tracking-tight text-ink sm:text-4xl">Assessments</h1>
          {/* On phones the search drops to its own full-width row below the title and button. */}
          <div className="order-last w-full sm:order-none sm:min-w-[16rem] sm:flex-1 sm:w-auto">
            <CandidateSearch onSelect={setCandidateId} />
          </div>
          <Link
            to="/recruiter/assessments/new"
            className="button-brutal inline-block border-2 border-ink bg-red px-6 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink"
          >
            New Assessment
          </Link>
        </div>

        {loading && <p className="text-sm text-ink-light">Loading...</p>}
        {error && <p className="text-sm font-semibold text-red">{error}</p>}
        {!loading && !error && assessments.length === 0 && (
          <p className="text-sm text-ink-light">No assessments yet. Create your first one.</p>
        )}

        <div className="grid gap-6 sm:grid-cols-2">
          {assessments.map((assessment) => (
            <article key={assessment.id} className="border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
              <div className="mb-6 flex items-start justify-between">
                <span className="font-mono text-sm font-medium">
                  {assessment.typeOfInterview} &middot; {assessment.durationMinutes} min
                </span>
                <span
                  className={`border-2 px-4 py-1 text-sm font-bold tracking-wide ${
                    assessment.status === "OPEN" ? "border-blue text-blue" : "border-ink/40 text-ink-light"
                  }`}
                >
                  {assessment.status}
                </span>
              </div>
              {assessment.phase !== "unscheduled" && (
                <p className="mb-3 font-mono text-xs text-ink-light">
                  {assessment.phase.toUpperCase()}
                  {assessment.startsAt && ` · from ${new Date(assessment.startsAt).toLocaleString()}`}
                  {assessment.endsAt && ` · until ${new Date(assessment.endsAt).toLocaleString()}`}
                </p>
              )}
              {assessment.questionSequence?.name && (
                <p className="-mt-3 mb-3 text-sm text-ink-light">{assessment.questionSequence.name}</p>
              )}
              {assessment.format && (
                <div className="mb-6 flex flex-wrap gap-2 font-mono text-[11px] font-bold uppercase tracking-widest">
                  <span className="border-2 border-ink px-2 py-0.5">{assessment.format.total + (assessment.format.aptitude ?? 0)} questions</span>
                  {assessment.format.aptitude > 0 && (
                    <span className="border-2 border-ink px-2 py-0.5">{assessment.format.aptitude} aptitude</span>
                  )}
                  <span className="border-2 border-red px-2 py-0.5 text-red">{assessment.format.noAi} without AI</span>
                  <span className="border-2 border-blue px-2 py-0.5 text-blue">{assessment.format.ai} with AI</span>
                  {assessment.customQuestionCount > 0 && (
                    <span className="border-2 border-ink/40 px-2 py-0.5 text-ink-light">{assessment.customQuestionCount} custom</span>
                  )}
                </div>
              )}

              <div className="mb-8 flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-3 border-2 border-ink bg-cream-dark px-3 py-1 font-mono text-sm">
                  <span>{assessment.token}</span>
                  <button type="button" onClick={() => copyToken(assessment.token)} className="cursor-pointer hover:underline">
                    {copied === assessment.token ? "copied" : "copy"}
                  </button>
                </div>
                <span className="font-mono text-sm text-ink-light">created {new Date(assessment.createdAt).toLocaleDateString()}</span>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/recruiter/assessments/${assessment.id}`)}
                  className="button-brutal border-[3px] border-ink bg-cream-light px-6 py-3 text-sm font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream"
                >
                  View Results
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/recruiter/assessments/${assessment.id}/comparison`)}
                  className="button-brutal border-[3px] border-ink bg-cream-light px-6 py-3 text-sm font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream"
                >
                  AI vs No-AI
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/recruiter/assessments/${assessment.id}/monitor`)}
                  className="button-brutal border-[3px] border-ink bg-red px-6 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink"
                >
                  Live Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => toggleStatus(assessment)}
                  className="button-brutal border-2 border-ink/40 bg-cream-light px-4 py-3 text-xs font-bold uppercase tracking-wide text-ink-light hover:border-ink hover:text-ink"
                >
                  {assessment.status === "OPEN" ? "Close to new candidates" : "Reopen"}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      {candidateId && <CandidateProfileModal key={candidateId} candidateId={candidateId} onClose={closeCandidate} />}
    </div>
  );
}