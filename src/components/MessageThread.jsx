import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api.js";

// One recruiter <-> candidate conversation. Used by the recruiter's profile panel and the candidate's inbox.
//   path          GET loads { messages }, POST sends one. e.g. "/talent/<candidateId>/messages"
//   viewer        "recruiter" | "candidate": decides which bubbles are "mine"
//   canAttachCode recruiters get a meeting code field
const POLL_MS = 15000;

const fieldClass =
  "w-full border-2 border-ink bg-cream-light px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-ink-light/50 focus:border-blue focus:ring-2 focus:ring-blue/30";

const isHttpUrl = (v) => /^https?:\/\//i.test(v);

function timeLabel(iso) {
  return new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function MeetingCode({ code, mine }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-2 space-y-1 border-2 border-ink bg-cream-light p-2 text-ink">
      <p className="text-[10px] font-bold uppercase tracking-widest text-ink-light">Meeting code</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="break-all font-mono text-sm font-medium">{code}</span>
        <button type="button" onClick={copy} className="text-xs font-bold uppercase underline">
          {copied ? "Copied" : "Copy"}
        </button>
        {isHttpUrl(code) && (
          <a href={code} target="_blank" rel="noopener noreferrer" className="text-xs font-bold uppercase underline">
            {mine ? "Open link" : "Join"}
          </a>
        )}
      </div>
    </div>
  );
}

export default function MessageThread({ path, viewer, canAttachCode = false, emptyText = "No messages yet." }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [body, setBody] = useState("");
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const listRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const data = await api(path);
      setMessages(data.messages);
      setLoadError("");
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [path]);

  // Load now, then keep checking while the tab is visible so replies and meeting codes show up on their own.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- reset when the thread path changes */
    setLoading(true);
    setMessages([]);
    /* eslint-enable react-hooks/set-state-in-effect */
    load();
    const timer = window.setInterval(() => {
      if (!document.hidden) load();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  // Stick to the newest message.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  async function send(e) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setSendError("");
    try {
      const payload = canAttachCode ? { body, meetingCode: code } : { body };
      const { message } = await api(path, { method: "POST", body: payload });
      setMessages((list) => [...list, message]);
      setBody("");
      setCode("");
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  }

  const canSend = !sending && (body.trim() || code.trim());

  return (
    <div className="space-y-4">
      <div
        ref={listRef}
        aria-live="polite"
        className="max-h-[45vh] min-h-[10rem] space-y-3 overflow-y-auto border-2 border-ink bg-cream p-3"
      >
        {loading && <p className="text-sm text-ink-light">Loading messages...</p>}
        {!loading && loadError && <p className="text-sm font-semibold text-red">{loadError}</p>}
        {!loading && !loadError && messages.length === 0 && <p className="text-sm text-ink-light">{emptyText}</p>}

        {messages.map((m) => {
          const mine = m.sender === viewer;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] border-2 border-ink px-3 py-2 text-sm ${
                  mine ? "bg-blue text-cream" : "bg-cream-light text-ink"
                }`}
              >
                {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                {m.meetingCode && <MeetingCode code={m.meetingCode} mine={mine} />}
                <p className={`mt-1 text-[10px] ${mine ? "text-cream/80" : "text-ink-light"}`}>{timeLabel(m.createdAt)}</p>
              </div>
            </div>
          );
        })}
      </div>

      <form onSubmit={send} className="space-y-3">
        {canAttachCode && (
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-light">Meeting code or link (optional)</span>
            <input
              className={`${fieldClass} font-mono`}
              maxLength={200}
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. abc-defg-hij or https://meet.google.com/..."
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
        )}
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-light">Message</span>
          <textarea
            className={`${fieldClass} min-h-[72px] resize-y`}
            maxLength={1000}
            placeholder={canAttachCode ? "e.g. Your interview is tomorrow at 10am." : "Write a reply..."}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && canSend) send(e);
            }}
          />
        </label>
        {sendError && (
          <p role="alert" className="text-xs font-semibold text-red">
            {sendError}
          </p>
        )}
        <button
          type="submit"
          disabled={!canSend}
          className="button-brutal inline-flex w-full items-center justify-center border-[3px] border-ink bg-red px-5 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </div>
  );
}