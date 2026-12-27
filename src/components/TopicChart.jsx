import { useState } from "react";

const PARTS = [
  ["all", "All"],
  ["aptitude", "Aptitude"],
  ["no-ai", "No AI"],
  ["ai", "With AI"],
];
const BAR = { aptitude: "bar-plain", "no-ai": "bar-noai", ai: "bar-ai" };

// Points per topic as bars: filter by part, put the weakest first, select a bar for its points.
export default function TopicChart({ topics }) {
  const [part, setPart] = useState("all");
  const [weakest, setWeakest] = useState(false);
  const [picked, setPicked] = useState(null);
  const all = topics.map((t) => ({ ...t, pct: t.max ? Math.round((t.score / t.max) * 100) : null }));
  const shown = all.filter((t) => part === "all" || t.section === part);
  if (weakest) shown.sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101));
  const graded = all.filter((t) => t.pct != null);
  const strong = graded.filter((t) => t.pct >= 70).length;
  const weak = graded.filter((t) => t.pct < 50).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="group" aria-label="Part of the test" className="stepper text-xs">
          {PARTS.filter(([id]) => id === "all" || all.some((t) => t.section === id)).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={part === id} onClick={() => setPart(id)} className="!px-3">
              {label}
            </button>
          ))}
        </span>
        <button type="button" aria-pressed={weakest} onClick={() => setWeakest(!weakest)} className="key">
          {weakest ? "Weakest first" : "In order asked"}
        </button>
      </div>
      <p className="text-xs text-ink-light">
        {strong} strong (70% or more), {weak} to work on (under 50%), out of {graded.length} topics.
      </p>
      <ul className="space-y-1">
        {shown.map((t) => (
          <li key={t.key}>
            <button type="button" aria-expanded={picked === t.key} onClick={() => setPicked(picked === t.key ? null : t.key)} className="chart-row">
              <span className="min-w-0 truncate text-left text-xs">{t.label}</span>
              <span className="meter !mt-0 !h-3">
                <i className={`bar ${BAR[t.section] ?? "bar-plain"}`} style={{ width: `${t.pct ?? 0}%` }} />
              </span>
              <span className="text-right text-xs font-bold">{t.pct == null ? "\u2014" : `${t.pct}%`}</span>
            </button>
            {picked === t.key && (
              <p className="swap px-3 py-2 text-xs text-ink-light">
                <b className="text-ink">{t.label}</b>: {t.pct == null ? "not graded yet" : `${t.score} of ${t.max} points`}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
