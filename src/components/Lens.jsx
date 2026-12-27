import { useRef, useState } from "react";

// Three resumes that look alike, with each person's way of working underneath. A round window shows what is
// below. Made-up examples. The pointer is followed 1:1 by writing styles directly, so nothing re-renders.
const PEOPLE = [
  ["Candidate A", "Starts fixing straight away.", "Stops at the first thing that seems to work."],
  ["Candidate B", "Asks what changed first.", "Checks the fix, then writes down the cause."],
  ["Candidate C", "Names the risk up front.", "Keeps a way back in case the plan fails."],
];
const R = 130;
const clamp = (v) => Math.min(100, Math.max(0, v));

export default function Lens() {
  const under = useRef(null);
  const ring = useRef(null);
  const at = useRef({ x: 50, y: 50 }); // percent of the stage
  const [all, setAll] = useState(false);

  function move(x, y) {
    at.current = { x: clamp(x), y: clamp(y) };
    const { x: px, y: py } = at.current;
    under.current.style.clipPath = `circle(${R}px at ${px}% ${py}%)`;
    ring.current.style.left = `${px}%`;
    ring.current.style.top = `${py}%`;
  }
  function follow(e) {
    const box = e.currentTarget.getBoundingClientRect();
    move(((e.clientX - box.left) / box.width) * 100, ((e.clientY - box.top) / box.height) * 100);
  }
  // A mouse leads the window by moving; a finger taps to place it, or drags it by the ring.
  function onMove(e) {
    if (!all && (e.pointerType === "mouse" || ring.current.hasPointerCapture(e.pointerId))) follow(e);
  }
  function onKey(e) {
    const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
    if (!step) return;
    e.preventDefault();
    move(at.current.x + step[0], at.current.y + step[1]);
  }
  function toggle() {
    // Only this change is animated; while tracking, a transition would make the window trail the pointer.
    under.current.style.transition = "clip-path 350ms cubic-bezier(0.77, 0, 0.175, 1)";
    under.current.style.clipPath = all ? `circle(${R}px at ${at.current.x}% ${at.current.y}%)` : `circle(150% at ${at.current.x}% ${at.current.y}%)`;
    setTimeout(() => under.current && (under.current.style.transition = ""), 360);
    setAll(!all);
  }

  return (
    <div>
      <p className="mb-6 text-lg text-ink-light">On paper they match. Move the window to see how each one works.</p>
      <div onPointerMove={onMove} onPointerDown={(e) => !all && follow(e)} className="relative grid select-none overflow-hidden rounded-3xl border border-line">
        <div aria-hidden="true" className="col-start-1 row-start-1 grid gap-4 bg-cream-light p-4 sm:p-6 md:grid-cols-3">
          {PEOPLE.map(([name]) => (
            <div key={name} className="min-h-60 rounded-2xl border border-line p-6">
              <p className="font-display text-xl">{name}</p>
              <p className="mt-1 text-sm text-ink-light">Computer Science graduate</p>
              {[90, 75, 82, 60, 70].map((w) => (
                <div key={w} className="mt-4 h-2 rounded-full bg-ink/15" style={{ width: `${w}%` }} />
              ))}
            </div>
          ))}
        </div>
        <div ref={under} className="col-start-1 row-start-1 grid gap-4 bg-ink p-4 text-cream sm:p-6 md:grid-cols-3" style={{ clipPath: `circle(${R}px at 50% 50%)` }}>
          {PEOPLE.map(([name, first, then]) => (
            <div key={name} className="flex min-h-60 flex-col justify-center gap-4 p-6 text-center">
              <p className="sr-only">{name}</p>
              <p className="font-display text-2xl leading-snug">{first}</p>
              <p className="leading-relaxed opacity-80">{then}</p>
            </div>
          ))}
        </div>
        <button
          ref={ring}
          type="button"
          aria-label="Viewing window. Move it with the arrow keys."
          onKeyDown={onKey}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none border-4 border-red transition-opacity duration-200 active:cursor-grabbing ${all ? "pointer-events-none invisible opacity-0" : ""}`}
          style={{ left: "50%", top: "50%", width: R * 2, height: R * 2, borderRadius: "50%" }}
        />
      </div>
      <button type="button" aria-pressed={all} onClick={toggle} className="button-brutal mt-5 border border-line bg-cream-light px-6 py-3 font-semibold">
        {all ? "Back to the resumes" : "Show everything"}
      </button>
    </div>
  );
}
