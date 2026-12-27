import { useState } from "react";

// A sheet of bubble wrap, just for fun. Click or press Enter to pop one, or hold the mouse down and sweep.
const COUNT = 60;

export default function BubbleWrap() {
  const [popped, setPopped] = useState(() => new Set());
  const [sheet, setSheet] = useState(1);
  const done = popped.size === COUNT;

  const pop = (i) => setPopped((old) => (old.has(i) ? old : new Set(old).add(i)));
  function reset() {
    setPopped(new Set());
    setSheet((n) => n + 1);
  }

  return (
    <div>
      <p className="mb-6 text-lg text-ink-light">Nothing to do with hiring. Pop a few, or hold and sweep across.</p>
      <div className="rounded-3xl border border-line bg-cream-light p-4 sm:p-6">
        <div key={sheet} className="grid grid-cols-6 gap-2 sm:grid-cols-10 sm:gap-3">
          {Array.from({ length: COUNT }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Bubble ${i + 1}${popped.has(i) ? ", popped" : ""}`}
              aria-pressed={popped.has(i)}
              onClick={() => pop(i)}
              onPointerEnter={(e) => e.pointerType === "mouse" && e.buttons === 1 && pop(i)}
              onPointerDown={(e) => e.pointerType === "mouse" && e.button === 0 && pop(i)}
              className="bubble aspect-square w-full"
            />
          ))}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <p aria-live="polite" className="font-semibold">
          {done ? "All popped. Very satisfying." : `${popped.size} of ${COUNT} popped`}
        </p>
        <button type="button" onClick={reset} disabled={!popped.size} className="button-brutal border border-line bg-cream-light px-6 py-3 font-semibold disabled:opacity-50">
          Fresh sheet
        </button>
      </div>
    </div>
  );
}
