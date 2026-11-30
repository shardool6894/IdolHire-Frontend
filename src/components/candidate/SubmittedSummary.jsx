// What a candidate sees once the test is submitted: a short summary only. No questions, answers or
// per-question scores.
function Section({ title, children }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-bold uppercase tracking-wide text-ink">{title}</h3>
      {children}
    </div>
  );
}

export default function SubmittedSummary({ results, showAiUsage = true }) {
  const flags = results?.flags;
  const usage = results?.aiUsage;
  return (
    <div className="space-y-6 border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
      <div className="space-y-2">
        <h2 className="font-display text-xl uppercase tracking-tight text-ink">Test submitted</h2>
        <p className="text-base">Your responses have been sent to the recruiter.</p>
      </div>

      <Section title="Overall performance">
        <p className="whitespace-pre-wrap text-sm leading-relaxed">
          {results?.overallFeedback || "Feedback isn’t available yet."}
        </p>
      </Section>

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
