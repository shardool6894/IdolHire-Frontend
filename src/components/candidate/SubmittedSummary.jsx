// What a candidate sees once the test is submitted: a short summary only. No questions, answers or
// per-question scores.
import { useEffect, useState } from "react";
import { api } from "../../api.js";
import TopicChart from "../TopicChart.jsx";

const POLL_MS = 4000;
const POLL_GIVE_UP_MS = 5 * 60 * 1000;

function Section({ title, children }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      {children}
    </div>
  );
}

export default function SubmittedSummary({ results: submitted, attemptId, showAiUsage = true }) {
  // AI feedback can take a while (provider rate limits), so submit answers first and this fetches the rest.
  const [fetched, setFetched] = useState(null);
  const [gaveUp, setGaveUp] = useState(false);
  const results = fetched ?? submitted;
  const waiting = Boolean(attemptId) && !results?.overallFeedback && !gaveUp;

  useEffect(() => {
    if (!waiting) return undefined;
    let stopped = false;
    let timer;
    const deadline = Date.now() + POLL_GIVE_UP_MS;
    const poll = async () => {
      try {
        const data = await api(`/attempts/${attemptId}/summary`);
        if (stopped) return;
        setFetched(data.results);
        if (data.ready) return;
      } catch {
        /* try again on the next tick */
      }
      if (stopped) return;
      if (Date.now() > deadline) setGaveUp(true);
      else timer = window.setTimeout(poll, POLL_MS);
    };
    timer = window.setTimeout(poll, POLL_MS);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [waiting, attemptId]);

  const flags = results?.flags;
  const usage = results?.aiUsage;
  return (
    <div className="space-y-6 border border-line bg-cream-light p-8 shadow-hard-lg">
      <div className="space-y-2">
        <h2 className="font-display text-xl text-ink">Test submitted</h2>
        <p className="text-base">Your responses have been sent to the recruiter.</p>
      </div>

      <Section title="Overall performance">
        <p className="whitespace-pre-wrap text-sm leading-relaxed">
          {results?.overallFeedback || (waiting ? "Your feedback is being prepared. It will appear here in a moment." : "Feedback isn’t available yet.")}
        </p>
      </Section>

      {results?.topics?.length > 0 && (
        <Section title="How you did by topic">
          <TopicChart topics={results.topics} />
        </Section>
      )}

      {results?.improvementAreas?.length > 0 && (
        <Section title="What you can improve">
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed">
            {results.improvementAreas.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Flags in this test">
        <p className="text-sm">
          {flags?.total > 0
            ? `${flags.total} flag${flags.total === 1 ? "" : "s"} recorded and visible to the recruiter.`
            : "No flags were recorded."}
        </p>
      </Section>

      {showAiUsage && (
        <Section title="AI usage">
          <ul className="space-y-1 font-mono text-sm">
            <li className="flex justify-between gap-4 border-b border-ink/15 py-1">
              <span>Questions asked to the AI</span>
              <span className="font-bold">{usage?.questionsAsked ?? 0}</span>
            </li>
            <li className="flex justify-between gap-4 border-b border-ink/15 py-1">
              <span>Tokens used</span>
              <span className="font-bold">{(usage?.tokensUsed ?? 0).toLocaleString()}</span>
            </li>
          </ul>
        </Section>
      )}
    </div>
  );
}
