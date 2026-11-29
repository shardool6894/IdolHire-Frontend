import { useEffect, useId, useRef, useState } from "react";
import { api } from "../../api.js";

// Search box for the recruiter header. Matches candidate NAMES only and forgives small typos (the server
// does the matching). With an empty box it lists recent conversations so replies are easy to find.
//   onSelect(candidateId) is called when a name is picked.
const DEBOUNCE_MS = 250;

export default function CandidateSearch({ onSelect }) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [recent, setRecent] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | loading | error
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef(null);
  const latestRequest = useRef(0);

  const trimmed = query.trim();
  const showingRecent = trimmed.length < 2;

  // Rows are normalised so search results and recent conversations render the same way.
  const rows = showingRecent
    ? recent.map((c) => ({
        id: c.candidate.id,
        name: c.candidate.name,
        sub: c.last.meetingCode ? `Meeting code: ${c.last.meetingCode}` : c.last.body,
        unread: c.unread,
      }))
    : results.map((c) => ({ id: c.id, name: c.name, sub: [c.headline, c.location].filter(Boolean).join(" · ") }));

  // Debounced search. Older responses are ignored so a slow request can't overwrite a newer one.
  useEffect(() => {
    const requestId = ++latestRequest.current;
    if (trimmed.length < 2) {
      /* eslint-disable react-hooks/set-state-in-effect -- clear stale results for short queries */
      setResults([]);
      setStatus("idle");
      /* eslint-enable react-hooks/set-state-in-effect */
      return undefined;
    }
    setStatus("loading");
    const timer = window.setTimeout(async () => {
      try {
        const data = await api(`/talent/search?q=${encodeURIComponent(trimmed)}`);
        if (requestId !== latestRequest.current) return;
        setResults(data.candidates);
        setActive(-1);
        setStatus("idle");
      } catch {
        if (requestId === latestRequest.current) setStatus("error");
      }
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [trimmed]);

  // Close when clicking anywhere else.
  useEffect(() => {
    function onPointerDown(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  async function handleFocus() {
    setOpen(true);
    try {
      const data = await api("/talent/conversations");
      setRecent(data.conversations);
    } catch {
      // Recent conversations are a convenience: stay quiet if they fail to load.
    }
  }

  function choose(row) {
    if (!row) return;
    setOpen(false);
    onSelect(row.id);
  }

  function handleKeyDown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (rows.length ? (i + 1) % rows.length : -1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (rows.length ? (i <= 0 ? rows.length - 1 : i - 1) : -1));
    } else if (e.key === "Enter") {
      if (open && active >= 0) {
        e.preventDefault();
        choose(rows[active]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  let message = null;
  if (showingRecent && rows.length === 0) message = "Type at least 2 letters of a name. Small typos are fine.";
  else if (!showingRecent && status === "loading") message = "Searching...";
  else if (!showingRecent && status === "error") message = "Couldn’t search. Try again.";
  else if (!showingRecent && rows.length === 0) message = `No candidates match “${trimmed}”.`;

  return (
    <div ref={boxRef} className="relative w-full">
      <input
        type="search"
        role="combobox"
        aria-label="Search candidates by name"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Search candidates by name"
        className="w-full border-[3px] border-ink bg-cream-light px-4 py-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-light/60 focus:border-blue focus:ring-2 focus:ring-blue/30"
        value={query}
        onFocus={handleFocus}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
      />

      {open && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 border-[3px] border-ink bg-cream-light shadow-hard-lg">
          {showingRecent && rows.length > 0 && (
            <p className="border-b-2 border-ink px-4 py-2 text-xs font-semibold uppercase tracking-wide text-ink-light">
              Recent conversations
            </p>
          )}
          {message && <p className="px-4 py-3 text-sm text-ink-light">{message}</p>}

          <ul id={listId} role="listbox" className="max-h-72 overflow-y-auto">
            {rows.map((row, i) => (
              <li
                key={row.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(row)}
                className={`flex cursor-pointer items-center justify-between gap-3 border-b border-ink/20 px-4 py-3 last:border-b-0 ${
                  i === active ? "bg-cream-dark" : ""
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-ink">{row.name}</span>
                  {row.sub && <span className="block truncate text-xs text-ink-light">{row.sub}</span>}
                </span>
                {row.unread > 0 && (
                  <span className="shrink-0 border-2 border-ink bg-red px-2 py-0.5 text-xs font-bold text-cream">
                    {row.unread} new
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}