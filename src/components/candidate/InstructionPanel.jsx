// Shown before the test starts. The clock does not run until the candidate presses Start.
function aiText({ aiQuestions, aptitudeQuestions = 0, firstAiQuestion, questionCount }) {
  if (!aiQuestions) return "AI help is not available in this test.";
  if (firstAiQuestion === 1) return `AI Helper is available on all ${questionCount} questions.`;
  const apt = aptitudeQuestions ? `Part 1: ${aptitudeQuestions} multiple-choice aptitude questions (no AI help). ` : "";
  const noAiFrom = aptitudeQuestions + 1;
  return `${apt}Part 2: questions ${noAiFrom}–${firstAiQuestion - 1} without AI help. Part 3: questions ${firstAiQuestion}–${questionCount} (${aiQuestions}) with the AI Helper.`;
}

function Fact({ label, children }) {
  return (
    <div className="border-2 border-ink bg-cream px-4 py-3">
      <p className="font-mono text-xs font-bold uppercase tracking-widest text-ink-light">{label}</p>
      <p className="mt-1 text-lg font-bold text-ink">{children}</p>
    </div>
  );
}

export default function InstructionPanel({ info, onStart, starting, error }) {
  const aptitude = info.typeOfInterview === "Aptitude";
  const rules = [
    `The timer (${info.durationMinutes} minutes) starts when you press Start. The test is submitted automatically when time runs out.`,
    "Questions come one at a time, in order. An answer is final once submitted and you can't go back.",
    "You can skip a question. Skipping is final and the question scores zero.",
    "Stay on this page. Switching tabs or windows, copying, pasting and right-clicking are recorded and shown to the recruiter.",
    "Only one device or browser can be signed in to your account during the test.",
    ...(aptitude ? [] : ["Submitting an answer closes the AI Helper for that question."]),
  ];

  return (
    <div className="mx-auto mt-8 max-w-2xl space-y-6 border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-widest text-red">Before you start</p>
        <h1 className="font-display text-2xl uppercase tracking-tight text-ink">{info.name}</h1>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Fact label="Duration">{info.durationMinutes} minutes</Fact>
        <Fact label="Questions">{info.questionCount}</Fact>
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wide text-ink">AI availability</h2>
        <p className="text-sm leading-relaxed">{aiText(info)}</p>
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wide text-ink">Rules</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
          {rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>

      {error && <p className="text-sm font-semibold text-red">{error}</p>}

      <button
        type="button"
        onClick={onStart}
        disabled={starting}
        className="button-brutal border-[3px] border-ink bg-red px-6 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        {starting ? "Starting..." : "Start test"}
      </button>
    </div>
  );
}
