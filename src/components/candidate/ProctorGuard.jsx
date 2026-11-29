import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api.js";

const MESSAGES = {
  tab_switch: "You switched to another tab or window.",
  window_blur: "The test window lost focus.",
  copy: "Copying is not allowed during the test.",
  cut: "Cutting is not allowed during the test.",
  paste: "Pasting is not allowed during the test.",
  context_menu: "Right-click is disabled during the test.",
  devtools_shortcut: "Developer tools shortcuts are not allowed during the test.",
  print_attempt: "Printing is not allowed during the test.",
  fullscreen_exit: "You left full-screen mode.",
  rapid_input: "Unusually fast text input was detected.",
  offline: "Your connection dropped.",
  session_conflict: "Another login was detected on your account.",
};

const norm = (t) => (t || "").replace(/\s+/g, " ").trim();

// Plain-text content of whatever editable the event happened in (textarea, input or CodeMirror).
function fieldEl(target) {
  if (!(target instanceof Element)) return null;
  if (target.matches("textarea,input")) return target;
  return target.closest(".cm-content") || (target.isContentEditable ? target : null);
}
const fieldText = (el) => (!el ? "" : "value" in el ? el.value : el.innerText || "");

// Where (if anywhere) the pasted text was already visible on the page before the paste.
function findSource(pasted, field) {
  const needle = norm(pasted);
  if (!needle) return "none";
  if (field && norm(fieldText(field)).includes(needle)) return "same_field";
  const others = [...document.querySelectorAll("textarea,input,.cm-content")].filter((el) => el !== field);
  if (others.some((el) => norm(fieldText(el)).includes(needle))) return "other_field";
  const clone = document.body.cloneNode(true);
  clone.querySelectorAll("textarea,input,.cm-editor,[role=alertdialog]").forEach((n) => n.remove());
  return norm(clone.textContent).includes(needle) ? "page_text" : "none";
}

// Watches the test page, logs suspicious events for the recruiter and shows a warning.
// It never ends or blocks the test.
export default function ProctorGuard({ attemptId, onSessionLost }) {
  const [warning, setWarning] = useState(null);
  const last = useRef({}); // type -> timestamp, to avoid duplicate flags from one action
  const hiddenAt = useRef(null);

  const flag = useCallback(
    (type, details, { warn = true, meta, dedupe = true } = {}) => {
      const now = Date.now();
      if (dedupe && now - (last.current[type] ?? 0) < 1500) return;
      last.current[type] = now;
      api(`/attempts/${attemptId}/proctor`, {
        method: "POST",
        body: { type, details, meta, at: new Date(now).toISOString() },
      }).catch((err) => err.status === 401 && onSessionLost?.());
      if (warn && MESSAGES[type]) setWarning({ type, text: MESSAGES[type], at: now });
    },
    [attemptId, onSessionLost]
  );

  useEffect(() => {
    const on = (target, ev, fn, opts) => {
      target.addEventListener(ev, fn, opts);
      return () => target.removeEventListener(ev, fn, opts);
    };
    const off = [
      on(document, "visibilitychange", () => {
        if (document.hidden) hiddenAt.current = Date.now();
        else if (hiddenAt.current) {
          const secs = Math.round((Date.now() - hiddenAt.current) / 1000);
          hiddenAt.current = null;
          flag("tab_switch", `Away from the test tab for ${secs}s`);
        }
      }),
      on(window, "blur", () => {
        // A tab switch also fires blur; give visibilitychange a moment so we log one warning, not two.
        setTimeout(() => !document.hidden && flag("window_blur", "Window lost focus"), 200);
      }),
      on(window, "focus", () => flag("window_focus", "Window regained focus", { warn: false })),
      on(document, "copy", () => flag("copy", "Copy action")),
      on(document, "cut", () => flag("cut", "Cut action")),
      on(
        document,
        "paste",
        (e) => {
          // Capture phase: read the state before the browser inserts the text, then measure the change.
          const pasted = e.clipboardData?.getData("text") ?? "";
          const field = fieldEl(e.target);
          const before = fieldText(field).length;
          const source = findSource(pasted, field);
          setTimeout(() => {
            const after = fieldText(field).length;
            flag("paste", `Pasted ${pasted.length} chars (${source === "none" ? "not seen on screen before" : "already on screen: " + source})`, {
              dedupe: false,
              meta: {
                pastedText: pasted.slice(0, 2000),
                pastedLength: pasted.length,
                wasOnScreen: source !== "none",
                source,
                fieldBefore: before,
                fieldAfter: after,
                netChange: after - before,
              },
            });
          }, 60);
        },
        true
      ),
      on(document, "contextmenu", (e) => {
        e.preventDefault();
        flag("context_menu", "Right-click");
      }),
      on(document, "keydown", (e) => {
        const k = e.key.toLowerCase();
        const mod = e.ctrlKey || e.metaKey;
        if (e.key === "F12" || (mod && e.shiftKey && ["i", "j", "c"].includes(k)) || (mod && k === "u")) {
          e.preventDefault();
          flag("devtools_shortcut", `Shortcut ${e.key}`);
        } else if (mod && k === "p") {
          e.preventDefault();
          flag("print_attempt", "Print shortcut");
        }
      }),
      on(document, "fullscreenchange", () => {
        if (!document.fullscreenElement) flag("fullscreen_exit", "Left full-screen");
      }),
      on(window, "offline", () => flag("offline", "Browser went offline")),
      // Large single insertions that aren't pastes (drag-drop, autofill, injected text).
      on(document, "input", (e) => {
        const len = e.data?.length ?? 0;
        if (e.inputType === "insertFromDrop" || len > 40) flag("rapid_input", `Input of ${len || "unknown"} chars via ${e.inputType}`);
      }),
    ];
    return () => off.forEach((f) => f());
  }, [flag]);

  // Heartbeat keeps this session marked active (so a second login is refused) and detects replaced sessions.
  useEffect(() => {
    const beat = () => api("/auth/me").catch((err) => err.status === 401 && onSessionLost?.());
    const t = window.setInterval(beat, 30000);
    return () => window.clearInterval(t);
  }, [onSessionLost]);

  if (!warning) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4" role="alertdialog" aria-modal="true">
      <div className="w-full max-w-md border-[3px] border-ink bg-cream-light p-6 shadow-hard-lg">
        <p className="font-mono text-xs uppercase tracking-widest text-red">Warning</p>
        <p className="mt-2 text-base font-semibold text-ink">{warning.text}</p>
        <p className="mt-2 text-sm text-ink-light">
          This activity has been recorded and will be visible to the recruiter. Your test continues; please
          stay on this page and work independently.
        </p>
        <button
          type="button"
          autoFocus
          onClick={() => setWarning(null)}
          className="button-brutal mt-5 border-2 border-ink bg-red px-4 py-2 text-xs font-bold uppercase tracking-wide text-cream"
        >
          I understand
        </button>
      </div>
    </div>
  );
}
