import { useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { api } from "../../api.js";

const dash = "\u2014";
const pct = (v) => (v == null ? dash : `${v}%`);
const min = (v) => (v == null ? dash : `${v} min`);
const num = (v) => (v == null ? dash : v);

// Difference column: green when the AI group is better. For time, lower is better.
function Delta({ a, b, unit = "", lowerBetter = false }) {
  if (a == null || b == null) return <span className="text-ink-light">{dash}</span>;
  const d = Math.round((b - a) * 10) / 10;
  const good = lowerBetter ? d < 0 : d > 0;
  const tone = d === 0 ? "text-ink-light" : good ? "text-green-700" : "text-red";
  return <span className={`font-bold ${tone}`}>{d > 0 ? "+" : ""}{d}{unit}</span>;
}

function Row({ label, no, ai, fmt = num, unit = "", lowerBetter = false, note }) {
  return (
    <div className="grid grid-cols-[1.6fr_1fr_1fr_1fr] items-center gap-4 border-t-2 border-ink/20 px-4 py-3 font-mono text-sm">
      <span className="font-bold text-ink" title={note}>{label}{note && <span className="ml-1 text-ink-light">*</span>}</span>
      <span className="text-right text-ink">{fmt(no)}</span>
      <span className="text-right text-ink">{fmt(ai)}</span>
      <span className="text-right"><Delta a={no} b={ai} unit={unit} lowerBetter={lowerBetter} /></span>
    </div>
  );
}

function Card({ title, children }) {
  return (
    <div className="border-[3px] border-ink bg-cream-light">
      <p className="border-b-[3px] border-ink bg-cream-dark px-4 py-2 font-mono text-xs font-bold uppercase tracking-widest text-ink">{title}</p>
      {children}
    </div>
  );
}

export default function AiComparison() {
  const { user, onLogout } = useOutletContext();
  const { id } = useParams();
  const navigate = useNavigate();
  const [scope, setScope] = useState(id); // an assessment id, or "all"
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    api(`/assessments/${scope}/comparison`)
      .then((d) => live && (setData(d), setError("")))
      .catch((e) => live && (setData(null), setError(e.message)));
    return () => { live = false; };
  }, [scope]);

  const n = data?.noAi;
  const a = data?.ai;
  const imp = data?.improvement;
  const empty = data && data.attempts === 0;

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
              <button type="button" onClick={onLogout} className="button-brutal border-2 border-ink bg-cream-light px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream">
                Log out
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 py-8">
          <div className="space-y-2">
            <button type="button" onClick={() => navigate(`/recruiter/assessments/${id}`)} className="font-mono text-xs uppercase tracking-widest text-ink-light hover:text-red">
              &larr; Results
            </button>
            <h1 className="font-display text-3xl uppercase tracking-tight text-ink sm:text-4xl">AI vs No-AI</h1>
            <p className="font-mono text-sm text-ink-light">
              Same candidates, two conditions: questions with the Helper locked vs questions with it on.
              {data ? ` ${data.attempts} attempt${data.attempts === 1 ? "" : "s"}${data.scope === "all" ? ` across ${data.assessments} assessments` : ""}.` : ""}
            </p>
          </div>
          <div className="flex">
            {[[id, "This assessment"], ["all", "All assessments"]].map(([v, label]) => (
              <button key={v} type="button" onClick={() => setScope(v)}
                className={`border-[3px] border-ink px-4 py-2 text-xs font-bold uppercase tracking-wide ${scope === v ? "bg-ink text-cream" : "bg-cream-light text-ink hover:bg-cream-dark"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="pb-4 text-sm font-semibold text-red">{error}</p>}
        {empty && <p className="border-2 border-ink bg-cream-light px-4 py-6 font-mono text-sm text-ink-light">No candidate has answered a question yet, so there is nothing to compare.</p>}

        {data && !empty && (
          <div className="space-y-8 pb-12">
            <Card title="Group comparison">
              <div className="grid grid-cols-[1.6fr_1fr_1fr_1fr] gap-4 px-4 py-2 text-right font-mono text-xs font-bold uppercase tracking-widest text-ink-light">
                <span className="text-left">Metric</span><span>No AI</span><span>AI</span><span>Diff</span>
              </div>
              <Row label="Average score" no={n.avgScore} ai={a.avgScore} fmt={pct} unit=" pts" note="Share of the section's maximum score." />
              <Row label="Median score" no={n.medianScore} ai={a.medianScore} fmt={pct} unit=" pts" />
              <Row label="Average time" no={n.avgMinutes} ai={a.avgMinutes} fmt={min} unit=" min" lowerBetter note="Time spent on the section. Only attempts made after time tracking was added are counted." />
              <Row label="Completion rate" no={n.completion} ai={a.completion} fmt={pct} unit=" pts" note="Average share of the section's questions answered (not skipped or left blank)." />
              <Row label="Questions attempted" no={n.avgAttempted} ai={a.avgAttempted} unit="" note="Average number of questions answered per candidate." />
              <Row label="Accuracy" no={n.accuracy} ai={a.accuracy} fmt={pct} unit=" pts" note="Of the questions answered, the share scored 3/5 or better." />
              <Row label="Coding performance" no={n.coding.avgScore} ai={a.coding.avgScore} fmt={pct} unit=" pts" note="Average score on answers submitted as code (SDE). Dash when the section has none." />
              <Row label="AI usage" no={n.aiUsage.rate} ai={a.aiUsage.rate} fmt={pct} unit=" pts" note="Share of the section's questions where the candidate asked the Helper. Always 0 when it is locked." />
              <Row label="AI-assisted improvement" no={null} ai={imp.avgDelta} fmt={(v) => (v == null ? dash : `${v > 0 ? "+" : ""}${v} pts`)} note="Each candidate's AI-section score minus their own No-AI-section score, averaged." />
              <p className="border-t-2 border-ink/20 px-4 py-2 font-mono text-xs text-ink-light">* Hover a metric name for its definition. Scores are percentages so sections of different sizes compare fairly.</p>
            </Card>

            <div className="grid gap-8 md:grid-cols-2">
              <Card title="AI-assisted improvement">
                <dl className="space-y-2 px-4 py-4 font-mono text-sm">
                  {[
                    ["Candidates compared", imp.candidates],
                    ["Average change", imp.avgDelta == null ? dash : `${imp.avgDelta > 0 ? "+" : ""}${imp.avgDelta} pts`],
                    ["Improved with AI", pct(imp.improvedShare)],
                    [`Used the Helper (${imp.usedAi.candidates})`, imp.usedAi.avgDelta == null ? dash : `${imp.usedAi.avgDelta > 0 ? "+" : ""}${imp.usedAi.avgDelta} pts`],
                    [`Never opened it (${imp.didNotUseAi.candidates})`, imp.didNotUseAi.avgDelta == null ? dash : `${imp.didNotUseAi.avgDelta > 0 ? "+" : ""}${imp.didNotUseAi.avgDelta} pts`],
                    ["Avg. AI steering score (1-5)", num(imp.avgSteeringScore)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4"><dt className="text-ink-light">{k}</dt><dd className="font-bold text-ink">{v}</dd></div>
                  ))}
                </dl>
              </Card>
              <Card title="How the Helper was used">
                <dl className="space-y-2 px-4 py-4 font-mono text-sm">
                  {[
                    ["Candidates who used it at all", pct(a.aiUsage.usedAtAll)],
                    ["Questions where it was used", pct(a.aiUsage.rate)],
                    ["Avg. messages sent", num(a.aiUsage.avgHelperMessages)],
                    ["Avg. tokens per attempt", num(a.aiUsage.avgTokens)],
                    ["Aptitude score (control, both groups)", pct(data.sections.aptitudeAvg)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4"><dt className="text-ink-light">{k}</dt><dd className="font-bold text-ink">{v}</dd></div>
                  ))}
                </dl>
              </Card>
            </div>

            <Card title="Section-wise score (average per question)">
              <div className="space-y-2 px-4 py-4">
                {data.sections.perQuestion.map((q) => (
                  <div key={q.question} className="grid grid-cols-[3.5rem_5rem_1fr_3.5rem] items-center gap-3 font-mono text-xs">
                    <span className="font-bold text-ink">Q{q.question}</span>
                    <span className="text-ink-light">{q.group === "ai" ? "AI" : "No AI"}</span>
                    <div className="h-4 border-2 border-ink bg-cream">
                      <div className={`h-full ${q.group === "ai" ? "bg-red" : "bg-blue"}`} style={{ width: `${q.avgScore ?? 0}%` }} />
                    </div>
                    <span className="text-right text-ink">{pct(q.avgScore)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
