import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Faq from "./Faq.jsx";
import SiteFooter from "./SiteFooter.jsx";
import SiteHeader from "./SiteHeader.jsx";
import FieldFigure from "./FieldFigure.jsx";
import BubbleWrap from "./BubbleWrap.jsx";

const SKILLS = [
  ["Knowledge", "What you know", "Aptitude, written and coding questions, answered alone against the clock."],
  ["Understanding", "Why it works", "Follow-up questions can build on your own answer, so explaining yourself matters as much as being right."],
  ["Prompting", "How you ask", "Where the AI Helper is open, use it. Recruiters read what you asked and see how you steered it."],
];

const primary = "button-brutal inline-block border border-line bg-red px-6 py-3 font-semibold text-cream-light";
const secondary = "button-brutal inline-block border border-line bg-cream-light px-6 py-3 font-semibold text-ink";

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
    <div className="bg-grid min-h-screen">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <SiteHeader />

        <main className="pb-20">
          <section className="grid items-center gap-8 py-8 lg:grid-cols-[1fr_1.1fr] lg:py-14">
            <div className="reveal space-y-7">
              <h1 className="font-display text-4xl leading-[1.05] sm:text-6xl">An AI model is only as smart as its user.</h1>
              <p className="max-w-md text-lg leading-relaxed text-ink-light">
                idolHire hires people for what they know, what they understand and how well they prompt.
              </p>
              <div className="flex flex-wrap gap-4">
                <Link to="/recruiter/auth" className={primary}>Run an assessment</Link>
                <Link to="/candidate/auth" className={secondary}>Take an assessment</Link>
              </div>
            </div>
            <FieldFigure />
          </section>

          <section className="reveal-on-scroll py-12">
            <h2 className="mb-6 font-display text-3xl">Take a little break</h2>
            <BubbleWrap />
          </section>

          <section className="reveal-on-scroll py-12">
            <h2 className="mb-6 font-display text-3xl">Three things worth hiring for</h2>
            <Doors />
          </section>

          <Faq />
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
