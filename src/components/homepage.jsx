import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Faq from "./Faq.jsx";
import SiteFooter from "./SiteFooter.jsx";
import SiteHeader from "./SiteHeader.jsx";
import AssessmentSandbox from "./landing/AssessmentSandbox.jsx";
// import Lens from "./Lens.jsx"; // used by the "Look beneath the surface" section, commented out below

const SKILLS = [
  ["Knowledge", "What you know", "Aptitude, written and coding questions, answered alone against the clock."],
  ["Understanding", "Why it works", "Follow-up questions can build on your own answer, so explaining yourself matters as much as being right."],
  ["Prompting", "How you ask", "Where the AI Helper is open, use it. Recruiters read what you asked and see how you steered it."],
];

const CAPABILITIES = ["SDE & Non-SDE tracks", "Tab-session enforcement", "Rubric-based AI grading"];

// Three doors: the one under the pointer (or tapped, or focused) swings wide and the others fold to their name.
function Doors() {
  const [open, setOpen] = useState(0);
  return (
    <div className="flex flex-col gap-3 md:h-72 md:flex-row">
      {SKILLS.map(([name, short, text], i) => (
        <button
          key={name}
          type="button"
          aria-expanded={open === i}
          onClick={() => setOpen(i)}
          onFocus={() => setOpen(i)}
          onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(i)}
          className={`flex min-w-0 basis-0 flex-col justify-between gap-4 border border-line p-6 text-left transition-all duration-500 max-md:basis-auto ${
            open === i ? "bg-ink text-cream md:grow-[3]" : "bg-cream-light md:grow"
          }`}
        >
          <span className="font-display text-xl sm:text-2xl">{name}</span>
          {open === i ? (
            <span className="swap block">
              <span className="block font-display text-3xl sm:text-4xl">{short}</span>
              <span className="mt-3 block max-w-md leading-relaxed opacity-80">{text}</span>
            </span>
          ) : (
            <span className="text-3xl" aria-hidden="true">+</span>
          )}
        </button>
      ))}
    </div>
  );
}

export default function Homepage() {
  const { hash, key } = useLocation();
  // The router doesn't scroll to "/#faq" by itself.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, key]);

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main>
        <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-6 py-12 lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[45fr_55fr] lg:gap-14 lg:px-10 lg:py-16">
          <div className="min-w-0">
            <h1 className="text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.035em] sm:text-5xl lg:text-[3.5rem]">
              An AI model is only as smart as its user.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-light">
              idolHire hires people for what they know, what they understand and how well they prompt.
            </p>
            <div className="mt-8 flex flex-col items-start gap-4">
              <Link
                to="/recruiter/auth"
                className="button-brutal inline-block rounded-md border border-ink bg-ink px-5 py-2.5 text-sm font-medium text-cream hover:bg-ink-light"
              >
                Create an assessment
              </Link>
              <Link to="/candidate/auth" className="text-sm text-ink-light transition-colors hover:text-ink">
                Have an invite code? Enter candidate portal →
              </Link>
            </div>
            <ul className="mt-12 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-5 font-mono text-xs text-muted">
              {CAPABILITIES.map((item) => (
                <li key={item} className="after:ml-3 after:content-['·'] last:after:content-none">
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <AssessmentSandbox />
        </section>

        <div className="mx-auto w-full max-w-7xl px-6 pb-20 lg:px-10">
          {/* "Look beneath the surface" section, commented out for now:
          <section className="reveal-on-scroll py-12">
            <h2 className="mb-6 font-display text-3xl">Take a little break</h2>
            <BubbleWrap />
          </section>
          */}

          <section className="reveal-on-scroll py-12">
            <h2 className="mb-6 font-display text-3xl">Three things worth hiring for</h2>
            <Doors />
          </section>

          <Faq />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
