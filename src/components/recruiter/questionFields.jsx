import { useRef, useState } from "react";

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const LOST = "■"; // what a PDF leaves behind when its font had no subscript glyph

// A textarea with subscript keys. A key replaces the selected text, else fills the next lost symbol, else types
// at the cursor, so "C■" or "Fe3C" can be put right with a click.
export function SubscriptArea({ value, onChange, label, ...props }) {
  const box = useRef(null);
  const lost = value.split(LOST).length - 1;

  function insert(char) {
    const el = box.current;
    let { selectionStart: from, selectionEnd: to } = el;
    if (from === to) {
      const hole = value.indexOf(LOST);
      if (hole !== -1) [from, to] = [hole, hole + 1];
    }
    onChange(value.slice(0, from) + char + value.slice(to));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(from + 1, from + 1);
    });
  }

  return (
    <div className="space-y-1.5">
      <textarea ref={box} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} {...props} />
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label={`Subscript digits for: ${label}`}>
        <span className="mr-1 text-[11px] text-ink-light">Subscript</span>
        {[...SUB].map((char, n) => (
          <button key={char} type="button" onClick={() => insert(char)} aria-label={`Insert subscript ${n}`} className="key">
            {char}
          </button>
        ))}
      </div>
      {lost > 0 && (
        <p className="text-xs font-semibold text-red">
          {lost} symbol{lost > 1 ? "s were" : " was"} missing from the PDF ({LOST}). Click a digit to fill the next one.
        </p>
      )}
    </div>
  );
}

// Drop or browse for the question PDF. The chosen file's name is shown once, inside the box.
export function PdfDrop({ file, reading, note, onFile }) {
  const [over, setOver] = useState(false);
  return (
    <div className="space-y-2">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!reading) onFile(e.dataTransfer.files?.[0]);
        }}
        className={`drop flex cursor-pointer items-center gap-4 border border-dashed px-4 py-4 ${over ? "drop-over" : "border-line"}`}
      >
        <input
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          className="sr-only"
          disabled={reading}
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = ""; // so the same file can be picked again
          }}
        />
        <span aria-hidden="true" className="flex h-12 w-10 shrink-0 items-end justify-center rounded-md border border-line bg-cream-light pb-1.5 text-[10px] font-bold text-red">
          PDF
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold text-ink">{file || "Drop your question PDF here"}</span>
          <span className="block text-xs text-ink-light">
            {reading ? "Reading… this can take a minute." : note || "Up to 4 MB and 15 questions"}
          </span>
        </span>
        <span className="button-brutal shrink-0 rounded-[10px] border border-line bg-cream-light px-3 py-1.5 text-xs font-bold text-ink">
          {file ? "Replace" : "Browse"}
        </span>
      </label>
      <p role="status" className="sr-only">{reading ? "Reading your PDF" : note}</p>
    </div>
  );
}
