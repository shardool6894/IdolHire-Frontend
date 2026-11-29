import { useCallback, useEffect, useState } from "react";
import { api } from "../../api.js";
import MessageThread from "../../components/MessageThread.jsx";

// The candidate's side of messaging: recruiters write to them here (usually to send a meeting code),
// and they can reply. Candidates can't start a conversation themselves.
const POLL_MS = 30000;

export default function CandidateInbox() {
  const [conversations, setConversations] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api("/candidates/me/conversations");
      setConversations(data.conversations);
      setUnread(data.unread);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
    const timer = window.setInterval(() => {
      if (!document.hidden) load();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const open = conversations.find((c) => c.recruiter.id === openId);

  function back() {
    setOpenId(null);
    load(); // opening a conversation marks it read, so refresh the badges
  }

  return (
    <section className="mx-auto max-w-2xl space-y-5 border-[3px] border-ink bg-cream-light p-6 shadow-hard-lg sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl uppercase tracking-tight text-ink">Messages</h1>
        {unread > 0 && !open && (
          <span className="border-2 border-ink bg-red px-2.5 py-0.5 text-xs font-bold text-cream">{unread} new</span>
        )}
        {open && (
          <button
            type="button"
            onClick={back}
            className="button-brutal border-2 border-ink bg-cream-light px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream"
          >
            Back
          </button>
        )}
      </div>

      {loading && <p className="text-sm text-ink-light">Loading...</p>}
      {error && <p className="text-sm font-semibold text-red">{error}</p>}

      {!loading && !error && conversations.length === 0 && (
        <p className="text-sm text-ink-light">
          No messages yet. When a recruiter sends you a meeting code, it will show up here.
        </p>
      )}

      {open ? (
        <div className="space-y-3">
          <p className="text-sm font-bold text-ink">{open.recruiter.name}</p>
          <MessageThread
            path={`/candidates/me/conversations/${open.recruiter.id}`}
            viewer="candidate"
            emptyText="No messages yet."
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {conversations.map((c) => (
            <li key={c.recruiter.id}>
              <button
                type="button"
                onClick={() => setOpenId(c.recruiter.id)}
                className="flex w-full items-center justify-between gap-3 border-2 border-ink bg-cream p-4 text-left hover:bg-cream-dark"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-ink">{c.recruiter.name}</span>
                  <span className="block truncate text-xs text-ink-light">
                    {c.last.sender === "candidate" ? "You: " : ""}
                    {c.last.meetingCode ? `Meeting code: ${c.last.meetingCode}` : c.last.body}
                  </span>
                </span>
                {c.unread > 0 && (
                  <span className="shrink-0 border-2 border-ink bg-red px-2 py-0.5 text-xs font-bold text-cream">
                    {c.unread} new
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}