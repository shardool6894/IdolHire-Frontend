import { useRef } from "react";

// A segmented control with tab semantics. Arrow keys, Home and End move between segments; only the selected
// segment is in the tab order. `panelId` points every segment at one shared panel (the prompt switcher);
// without it each segment controls `${idPrefix}-panel-${id}`.
export default function Segmented({ label, idPrefix, options, value, onChange, panelId, className = "" }) {
  const refs = useRef({});

  function onKeyDown(e) {
    const at = options.findIndex((o) => o.id === value);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: options.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = options[(to + options.length) % options.length];
    onChange(next.id);
    refs.current[next.id]?.focus();
  }

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className={`inline-flex rounded-md border border-line bg-cream-dark p-0.5 ${className}`}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            ref={(el) => {
              refs.current[o.id] = el;
            }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${o.id}`}
            aria-selected={on}
            aria-controls={panelId ?? `${idPrefix}-panel-${o.id}`}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.id)}
            className={`flex-1 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors duration-150 sm:flex-none ${
              on ? "bg-raised text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]" : "text-muted hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
