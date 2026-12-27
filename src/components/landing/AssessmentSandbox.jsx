import { useEffect, useState } from "react";
import CodeTab from "./CodeTab.jsx";
import PromptTab from "./PromptTab.jsx";
import Segmented from "./Segmented.jsx";
import { SESSION } from "./sandboxData.js";

const TABS = [
  { id: "code", label: "Technical / Code" },
  { id: "prompt", label: "AI & Prompt Eval" },
];

function Countdown({ from }) {
  const [left, setLeft] = useState(from);
  useEffect(() => {
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, []);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <span role="timer" aria-label="Time remaining" className="font-mono text-xs tabular-nums text-ink-light">
      {mm}:{ss}
    </span>
  );
}

// A self-contained preview of a live assessment, built from sample data. Both tabs stay mounted in the same grid
// cell, so the card keeps one height and a finished test run is still there when you come back to it.
export default function AssessmentSandbox() {
  const [tab, setTab] = useState("code");

  return (
    <section aria-label="Assessment preview" className="min-w-0 overflow-hidden rounded-lg border border-line bg-cream-light shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2 font-mono text-xs text-ink-light">
          <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" />
          <span className="sr-only">Live session</span>
          {SESSION.id}
        </div>
        <Segmented label="Assessment section" idPrefix="sandbox" options={TABS} value={tab} onChange={setTab} className="order-last w-full sm:order-none sm:w-auto" />
        <Countdown from={SESSION.seconds} />
      </div>

      <div className="grid">
        {TABS.map((t) => {
          const on = t.id === tab;
          return (
            <div
              key={t.id}
              role="tabpanel"
              id={`sandbox-panel-${t.id}`}
              aria-labelledby={`sandbox-tab-${t.id}`}
              inert={!on}
              className={`col-start-1 row-start-1 min-w-0 ${on ? "tab-in" : "invisible"}`}
            >
              {t.id === "code" ? <CodeTab /> : <PromptTab />}
            </div>
          );
        })}
      </div>
    </section>
  );
}
