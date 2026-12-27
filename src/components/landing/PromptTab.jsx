import { useState } from "react";
import Segmented from "./Segmented.jsx";
import { BRIEF, EVAL, VERSIONS } from "./sandboxData.js";

const label = "text-xs text-muted";

// Both versions sit in the same grid cell and only the chosen one is visible, so a box is always as tall as the
// taller version and nothing below it moves when the switcher changes.
function Stacked({ version, texts, as: Tag = "span", className = "" }) {
  return (
    <Tag className={`grid ${className}`}>
      {VERSIONS.map(({ id }) => (
        <span key={id} aria-hidden={id !== version} className={`col-start-1 row-start-1 ${id === version ? "swap" : "invisible"}`}>
          {texts[id]}
        </span>
      ))}
    </Tag>
  );
}
const both = (field) => ({ v1: EVAL.v1[field], v2: EVAL.v2[field] });
const box = "whitespace-pre-wrap rounded-md border border-line bg-cream-dark px-3 py-2.5 font-mono text-xs leading-relaxed";

export default function PromptTab() {
  const [version, setVersion] = useState("v2");
  const d = EVAL[version];
  const tone = d.check.tone === "ok" ? "text-ok" : "text-warn";
  const dot = d.check.tone === "ok" ? "bg-ok" : "bg-warn";

  return (
    <div className="space-y-4 px-4 py-4">
      <div>
        <p className="text-sm font-medium">{BRIEF.title}</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-light">{BRIEF.text}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={label}>Candidate prompt</span>
        <Segmented label="Prompt version" idPrefix="prompt" panelId="prompt-eval-panel" options={VERSIONS} value={version} onChange={setVersion} />
      </div>

      <div id="prompt-eval-panel" role="tabpanel" aria-labelledby={`prompt-tab-${version}`} className="space-y-4">
        <Stacked as="pre" version={version} texts={both("prompt")} className={`${box} text-ink`} />
        <div className="space-y-1.5">
          <p className={label}>AI output</p>
          <Stacked as="pre" version={version} texts={both("output")} className={`${box} text-ink-light`} />
        </div>
      </div>

      <div aria-live="polite" className="space-y-2.5">
        <p className={label}>Grading rubric</p>
        {d.bars.map(([name, pct, value]) => (
          <div key={name} className="grid grid-cols-[9.5rem_1fr_3rem] items-center gap-3 text-xs">
            <span className="text-ink-light">{name}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-line" role="presentation">
              <span className="block h-full rounded-full bg-ink-light transition-[width] duration-200 ease-out" style={{ width: `${pct}%` }} />
            </span>
            <span className="text-right font-mono tabular-nums text-ink">{value}</span>
          </div>
        ))}
        <div className="grid grid-cols-[9.5rem_1fr] items-center gap-3 text-xs">
          <span className="text-ink-light">Hallucination Check</span>
          <span className={`flex items-center justify-end gap-2 font-mono transition-colors duration-150 ${tone}`}>
            <span className={`h-1.5 w-1.5 rounded-full transition-colors duration-150 ${dot}`} aria-hidden="true" />
            {d.check.label}
          </span>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-x-2 border-t border-line pt-3 text-xs leading-relaxed text-ink-light">
          <span className="font-mono text-muted">Evaluator note</span>
          <Stacked version={version} texts={both("note")} />
        </div>
      </div>
    </div>
  );
}
