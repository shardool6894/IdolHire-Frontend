import { Children, useRef } from "react";

// One answer at a time on a track that glides sideways: numbered tabs, arrows, arrow keys, or a swipe.
// The frame stays as tall as the longest answer and the controls stick to the top, so the arrows never move.
export default function Slides({ at, onChange, tones, children }) {
  const slides = Children.toArray(children);
  const count = slides.length;
  const start = useRef(null);
  const now = Math.max(0, Math.min(at, count - 1)); // a refetch can return fewer answers
  const go = (n) => onChange(Math.max(0, Math.min(count - 1, n)));

  function onKeyDown(e) {
    if (e.key === "ArrowRight") go(now + 1);
    else if (e.key === "ArrowLeft") go(now - 1);
    else return;
    e.preventDefault();
  }
  // Touch and pen only, so a mouse can still select text.
  function onPointerUp(e) {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const dx = e.clientX - from.x;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - from.y)) go(now + (dx < 0 ? 1 : -1));
  }

  return (
    <section aria-roledescription="carousel" aria-label="Answers" onKeyDown={onKeyDown} className="space-y-3">
      <div className="slides-nav">
        <button type="button" onClick={() => go(now - 1)} aria-disabled={now === 0} aria-label="Previous question" className="arrow">
          &larr;
        </button>
        <div className="flex min-w-0 flex-1 flex-wrap justify-center gap-1.5">
          {slides.map((_, n) => (
            <button key={n} type="button" onClick={() => go(n)} aria-label={`Question ${n + 1}`} aria-current={n === now} className={`map-chip ${tones[n]}`}>
              {n + 1}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => go(now + 1)} aria-disabled={now === count - 1} aria-label="Next question" className="arrow">
          &rarr;
        </button>
      </div>

      <div
        className="slides-frame"
        onPointerDown={(e) => e.pointerType !== "mouse" && (start.current = { x: e.clientX, y: e.clientY })}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (start.current = null)}
      >
        <div className="slides-track" style={{ transform: `translateX(-${now * 100}%)` }}>
          {slides.map((slide, n) => (
            <div key={n} inert={n !== now} className={`slide ${n === now ? "slide-on" : ""}`}>
              {slide}
            </div>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="text-center text-xs text-ink-light">
        {now + 1} of {count}
      </p>
    </section>
  );
}
