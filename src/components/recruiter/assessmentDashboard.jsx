import { useCallback, useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { api } from "../../api.js";

const REFRESH_MS = 10_000;

const STATUS = {
  attempting: { label: "Attempting", tone: "text-blue" },
  disconnected: { label: "Disconnected", tone: "text-red" },
  submitted: { label: "Submitted", tone: "text-ink" },
  time_up: { label: "Time up", tone: "text-ink-light" },
};
const FILTERS = [["", "All"], ...Object.entries(STATUS).map(([k, v]) => [k, v.label])];
const ROW_GRID = "grid grid-cols-[1.5fr_auto_auto_auto_auto_auto_auto_auto] gap-4";
const fmtTime = (t) => (t ? new Date(t).toLocaleTimeString() : "\u2014");

function Tile({ label, value, tone = "text-ink", hint }) {
  return (
    <div className="border-2 border-ink bg-cream-light px-4 py-3" title={hint}>
      <p className="font-mono text-xs uppercase tracking-widest text-ink-light">{label}</p>
      <p className={`mt-1 font-mono text-2xl font-bold ${tone}`}>{value ?? "\u2014"}</p>
    </div>
  );
}

export default function AssessmentDashboard() {
  const { user, onLogout } = useOutletContext();
  const { id } = useParams();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [list, setList] = useState({ students: [], total: 0, page: 1, pages: 1 });
  const [q, setQ] = useState("");
  const [query, setQuery] = useState(""); // debounced q
  const [status, setStatus] = useState("");
  const [flagged, setFlagged] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setQuery(q);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page) });
    if (query) params.set("q", query);
    if (status) params.set("status", status);
    if (flagged) params.set("flagged", "1");
    try {
      const [dash, students] = await Promise.all([
        api(`/assessments/${id}/dashboard`),
        api(`/assessments/${id}/students?${params}`),
      ]);
      setSummary(dash);
      setList(students);
      setUpdatedAt(new Date());
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [id, page, query, status, flagged]);

  // Load now and whenever a filter changes, then refresh while the tab is visible.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
    const t = window.setInterval(() => !document.hidden && load(), REFRESH_MS);
    return () => window.clearInterval(t);
  }, [load]);

  const c = summary?.counts;
  const a = summary?.assessment;

  return (
    <div className="min-h-screen">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
        <div className="flex items-center justify-between border-b-2 border-ink px-1 py-4 sm:px-0">
          <span className="flex items-center gap-2 font-display text-base uppercase tracking-tight text-ink">
            <span className="inline-block h-2.5 w-2.5 shrink-0 border-2 border-ink bg-red" />
            idolHire
          </span>
          <div className="flex items-center gap-3">
            {user?.email && <span className="hidden font-mono text-xs text-ink-light sm:inline">{user.email}</span>}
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

        <div className="flex flex-wrap items-end justify-between gap-4 py-8">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => navigate("/recruiter/assessments")}
              className="font-mono text-xs uppercase tracking-widest text-ink-light hover:text-red"
            >
              &larr; Assessments
            </button>
            <h1 className="font-display text-3xl uppercase tracking-tight text-ink sm:text-4xl">Live dashboard</h1>
            <p className="font-mono text-sm text-ink-light">
              Token {a?.token ?? "\u2014"} &middot; {a ? `${a.durationMinutes} min` : "\u2014"}
              {a && a.phase !== "unscheduled" ? ` \u00b7 ${a.phase}` : ""}
              {updatedAt ? ` \u00b7 updated ${updatedAt.toLocaleTimeString()}` : ""}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate(`/recruiter/assessments/${id}/comparison`)}
              className="button-brutal border-[3px] border-ink bg-cream-light px-4 py-2 text-xs font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream"
            >
              AI vs No-AI
            </button>
            <button
              type="button"
              onClick={() => navigate(`/recruiter/assessments/${id}`)}
              className="button-brutal border-[3px] border-ink bg-cream-light px-4 py-2 text-xs font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream"
            >
              View results
            </button>
          </div>
        </div>

        {error && <p className="pb-4 text-sm font-semibold text-red">{error}</p>}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tile label="Registered" value={c?.registered} hint="Needs a candidate list (not uploaded yet)" />
          <Tile label="Joined" value={c?.joined} hint="Candidates who entered this assessment" />
          <Tile label="Online now" value={c?.online} hint="Active in the last 2 minutes" />
          <Tile label="Not started" value={c?.notStarted} hint="Needs a candidate list (not uploaded yet)" />
          <Tile label="Attempting" value={c?.attempting} tone="text-blue" />
          <Tile label="Disconnected" value={c?.disconnected} tone="text-red" hint="In progress but not seen for 2+ minutes" />
          <Tile label="Submitted" value={c?.submitted} />
          <Tile label="Time up" value={c?.timeUp} hint="Clock ran out without a final submit" />
          <Tile label="AI used" value={c?.aiUsers} hint="Candidates who asked the Helper at least once" />
          <Tile label="Flagged students" value={c?.flaggedStudents} tone={c?.flaggedStudents ? "text-red" : "text-ink"} />
          <Tile label="Total flags" value={c?.totalFlags} tone={c?.totalFlags ? "text-red" : "text-ink"} />
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email or candidate ID"
            className="min-w-[16rem] flex-1 border-2 border-ink bg-cream-light px-3 py-2 text-sm"
          />
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="border-2 border-ink bg-cream-light px-3 py-2 text-sm"
          >
            {FILTERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={flagged}
              onChange={(e) => {
                setFlagged(e.target.checked);
                setPage(1);
              }}
            />
            Flagged only
          </label>
        </div>

        <div className="mt-4 overflow-x-auto border-[3px] border-ink bg-cream-light shadow-hard-lg">
          <div className="min-w-[56rem]">
            <div className={`${ROW_GRID} border-b-2 border-ink bg-cream-dark px-6 py-3 font-mono text-xs uppercase tracking-widest text-ink-light`}>
              <span>Candidate</span>
              <span>Login</span>
              <span>Logout</span>
              <span>Started</span>
              <span>Status</span>
              <span>Progress</span>
              <span>AI</span>
              <span>Flags</span>
            </div>
            {list.students.length === 0 && (
              <p className="px-6 py-4 text-sm text-ink-light">
                {summary ? "No candidates match." : "Loading..."}
              </p>
            )}
            {list.students.map((s) => (
              <div key={s.attemptId} className={`${ROW_GRID} items-center border-b-2 border-ink/15 px-6 py-3 last:border-b-0`}>
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-semibold">{s.name}</span>
                  <span className="block truncate font-mono text-xs text-ink-light" title={s.candidateId}>
                    {s.email} &middot; ID {s.candidateId.slice(-8)}
                  </span>
                </span>
                <span className="font-mono text-xs">{fmtTime(s.loggedInAt)}</span>
                <span className="font-mono text-xs" title={s.sessions?.length > 1 ? `${s.sessions.length} sign-ins during this test` : undefined}>
                  {s.loggedOutAt ? fmtTime(s.loggedOutAt) : s.loggedInAt ? "Signed in" : "—"}
                </span>
                <span className="font-mono text-xs">{fmtTime(s.startedAt)}</span>
                <span className={`text-xs font-bold uppercase tracking-wide ${STATUS[s.status].tone}`}>
                  {STATUS[s.status].label}
                </span>
                <span className="font-mono text-xs">
                  {s.answered}/{s.total}
                </span>
                <span className="font-mono text-xs">{s.aiQuestionsUsed > 0 ? `${s.aiQuestionsUsed} Q` : "\u2014"}</span>
                <span className={`font-mono text-xs ${s.flags ? "font-bold text-red" : "text-ink-light"}`}>{s.flags || "\u2014"}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between font-mono text-xs text-ink-light">
          <span>{list.total} candidate{list.total === 1 ? "" : "s"}</span>
          <span className="flex items-center gap-3">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="hover:text-red disabled:opacity-40">
              &larr; Prev
            </button>
            Page {list.page} of {list.pages}
            <button type="button" disabled={page >= list.pages} onClick={() => setPage((p) => p + 1)} className="hover:text-red disabled:opacity-40">
              Next &rarr;
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
