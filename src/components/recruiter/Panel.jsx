import { useState } from "react";

// A floating panel that folds down to its title bar.
export default function Panel({ title, note, children }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="floating border border-ink/15">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
        <span className="min-w-0">
          <span className="font-display text-base text-ink">{title}</span>
          {note && <span className="ml-3 text-xs text-ink-light">{note}</span>}
        </span>
        <span className="key shrink-0">{open ? "Minimise" : "Expand"}</span>
      </button>
      <div className={`fold ${open ? "fold-open" : ""}`} inert={!open}>
        <div>
          <div className="space-y-6 px-4 pb-4">{children}</div>
        </div>
      </div>
    </section>
  );
}
