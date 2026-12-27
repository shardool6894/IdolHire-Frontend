import { useState } from "react";

const FAQ = [
  ["Students", "How do I take an assessment?", "Log in, enter the share token from your recruiter, read the instructions and press Start."],
  ["Students", "When does the timer begin?", "When you press Start. The test is submitted automatically when time runs out."],
  ["Students", "Can I go back and change an answer?", "No. A submitted answer is final, and a skipped question scores zero."],
  ["Students", "Can I use AI?", "Only on questions that include the AI Helper. It closes when you submit that answer."],
  ["Students", "What is recorded during a test?", "Switching tabs or windows, copying, pasting and right-clicking are recorded and shown to the recruiter."],
  ["Students", "Can I open it on two devices?", "No. One device or browser can be signed in to your account at a time during a test."],
  ["Recruiters", "How do candidates join?", "Create an assessment and share its token."],
  ["Recruiters", "Can I use my own questions?", "Yes. You can replace questions with your own when you set up an assessment."],
  ["Recruiters", "Can I stop new people joining?", "Yes. Close the assessment. Attempts already running continue."],
  ["Recruiters", "Can I take the results elsewhere?", "Yes. Results, AI interactions and code can be downloaded as CSV files."],
];

const pill = (on) => `border px-5 py-2 font-semibold transition-colors ${on ? "border-ink bg-ink text-cream" : "border-line hover:bg-cream-light"}`;

export default function Faq() {
  const [query, setQuery] = useState("");
  const [who, setWho] = useState("All");
  const q = query.trim().toLowerCase();
  const shown = FAQ.filter(([group, ask, answer]) => (who === "All" || group === who) && `${ask} ${answer}`.toLowerCase().includes(q));

  return (
    <section id="faq" className="scroll-mt-6 py-12">
      <h2 className="font-display text-3xl">Questions and answers</h2>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label="Search questions"
          placeholder="Search questions"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-60 flex-1 border border-line bg-cream-light px-4 py-2 outline-none"
        />
        {["All", "Students", "Recruiters"].map((name) => (
          <button key={name} type="button" aria-pressed={who === name} onClick={() => setWho(name)} className={pill(who === name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="mt-6 space-y-3">
        {shown.map(([, ask, answer]) => (
          <details key={ask} className="border border-line bg-cream-light px-5 py-4">
            <summary className="cursor-pointer font-display text-lg">{ask}</summary>
            <p className="swap mt-3 max-w-2xl leading-relaxed text-ink-light">{answer}</p>
          </details>
        ))}
        {shown.length === 0 && <p role="status" className="text-ink-light">No questions match that search.</p>}
      </div>
    </section>
  );
}
