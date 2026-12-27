import { useEffect } from "react";
import { Link } from "react-router-dom";
import SiteHeader from "./SiteHeader.jsx";
import SiteFooter from "./SiteFooter.jsx";

function Page({ title, intro, children }) {
  useEffect(() => {
    document.title = `${title} · idolHire`;
    window.scrollTo(0, 0);
    return () => {
      document.title = "idolHire";
    };
  }, [title]);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto w-full max-w-7xl px-6 lg:px-10">
        <main className="pb-24 pt-12">
          <h1 className="reveal font-display text-4xl sm:text-5xl">{title}</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-light">{intro}</p>
          {children}
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}

const ABOUT = [
  ["Knowledge", "Aptitude, written and coding questions, answered alone against the clock. What you know has nowhere to hide, and it finally gets to shine."],
  ["Understanding", "Follow-up questions can build on your own answer, so explaining why matters as much as getting it right."],
  ["Prompting", "Where the AI Helper is open, use it. Recruiters can read what you asked and see how you steered it."],
];

function Rows({ items }) {
  return (
    <dl className="divide-y divide-ink/15">
      {items.map(([term, text]) => (
        <div key={term} className="grid gap-1 py-5 sm:grid-cols-[14rem_1fr] sm:gap-6">
          <dt className="font-display text-lg">{term}</dt>
          <dd className="max-w-2xl leading-relaxed text-ink-light">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

export function About() {
  return (
    <Page title="About idolHire" intro="idolHire is a recruiting platform that hires people for what they know, what they understand and how well they work with AI.">
      <blockquote className="reveal mt-12 rounded-3xl bg-ink px-6 py-10 text-cream sm:px-12">
        <p className="font-display text-3xl leading-tight sm:text-5xl">An AI model is only as smart as its user.</p>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed opacity-80">
          That one line is why we built idolHire. Others treat AI in an interview as something to fear. We put it on the table and watch what you do with it.
        </p>
      </blockquote>

      <section className="mt-12">
        <h2 className="mb-2 font-display text-3xl">Three things worth hiring for</h2>
        <Rows items={ABOUT} />
      </section>

      <section className="mt-12 max-w-3xl space-y-4">
        <h2 className="font-display text-3xl">Why it matters</h2>
        <p className="text-lg leading-relaxed">
          Work now happens with AI in the room. The people who stand out are the ones who know enough to ask the right thing, and understand enough to
          judge what comes back. idolHire is built to find exactly those people: students get to prove more than a resume can say, and recruiters get to see
          thinking in action. Bold idea, built for how people really work. We are a little proud of it.
        </p>
<<<<<<< HEAD
        <Link to="/" className="button-brutal inline-block border border-line bg-ink px-6 py-3 font-semibold text-cream-light">
          Look beneath the surface
=======
        <Link to="/" className="button-brutal inline-block border border-line bg-red px-6 py-3 font-semibold text-cream-light">
          Take a little break
>>>>>>> 7d8a6c945bb47b5ac5963983db7bc062490ae70d
        </Link>
      </section>

    </Page>
  );
}
