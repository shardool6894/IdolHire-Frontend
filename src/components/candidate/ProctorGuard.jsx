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

// One flag per absence from the test. A short blur (address bar, a notification, a dialog) isn't flagged;
// switching tabs always is. Our own confirm()/alert() dialogs blur the window too, so they are ignored.
const BLUR_GRACE_MS = 1000;
const DIALOG_QUIET_MS = 600;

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
  const away = useRef(false); // true from the first blur/hidden until the window is focused again
  const logged = useRef(false); // this absence has already produced its one flag
  const hiddenDuring = useRef(false);
  const graceTimer = useRef(null);
  const quietUntil = useRef(0);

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
    const logAway = () => {
      if (!away.current || logged.current) return;
      logged.current = true;
      if (hiddenDuring.current) flag("tab_switch", "Switched to another tab or window", { dedupe: false });
      else flag("window_blur", "Window lost focus", { dedupe: false });
    };
    const startAway = () => {
      if (away.current || Date.now() < quietUntil.current) return;
      away.current = true;
      logged.current = false;
      hiddenDuring.current = document.hidden;
      clearTimeout(graceTimer.current);
      graceTimer.current = setTimeout(logAway, BLUR_GRACE_MS);
    };
    const endAway = () => {
      away.current = false;
      clearTimeout(graceTimer.current);
    };

    // The app's own confirm/alert/prompt dialogs steal focus: don't count that as the candidate leaving.
    const nativeDialogs = {};
    for (const name of ["confirm", "alert", "prompt"]) {
      nativeDialogs[name] = window[name];
      window[name] = (...args) => {
        quietUntil.current = Number.POSITIVE_INFINITY;
        try {
          return nativeDialogs[name].apply(window, args);
        } finally {
          quietUntil.current = Date.now() + DIALOG_QUIET_MS;
          endAway();
        }
      };
    }

    const on = (target, ev, fn, opts) => {
      target.addEventListener(ev, fn, opts);
      return () => target.removeEventListener(ev, fn, opts);
    };
    const off = [
      on(document, "visibilitychange", () => {
        if (document.hidden) {
          startAway();
          if (away.current) {
            hiddenDuring.current = true; // a tab switch is deliberate: log it now, once
            logAway();
          }
        } else if (document.hasFocus()) endAway();
      }),
      on(window, "blur", startAway),
      on(window, "focus", endAway),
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
    return () => {
      off.forEach((f) => f());
      clearTimeout(graceTimer.current);
      for (const name of Object.keys(nativeDialogs)) window[name] = nativeDialogs[name];
    };
  }, [flag]);

  // Heartbeat keeps this session marked active (so a second login is refused) and detects replaced sessions.
  useEffect(() => {
    // 40-50 s with jitter: the session counts as idle after 2 minutes, and thousands of candidates must not ping together.
    let timer;
    const schedule = () => {
      timer = window.setTimeout(beat, 40000 + Math.random() * 10000);
    };
    const beat = () => {
      api("/auth/heartbeat", { method: "POST" })
        .catch((err) => err.status === 401 && onSessionLost?.())
        .finally(schedule);
    };
    schedule();
    return () => window.clearTimeout(timer);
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