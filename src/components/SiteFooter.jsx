import { Link } from "react-router-dom";
import Logo from "./Logo.jsx";

const COLUMNS = [
  ["Product", [["About", "/about"], ["FAQ", "/#faq"]]],
  ["Recruiters", [["Log in", "/recruiter/auth"], ["Run an assessment", "/recruiter/auth"]]],
  ["Students", [["Log in", "/candidate/auth"], ["Take an assessment", "/candidate/auth"]]],
];

export default function SiteFooter() {
  return (
    <footer className="border-t border-line bg-cream-light">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo className="text-2xl" />
          <p className="max-w-xs leading-relaxed text-ink-light">Hiring for what people know, understand and can prompt.</p>
        </div>
        {COLUMNS.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2 className="font-semibold">{title}</h2>
            <ul className="mt-3 space-y-2 text-ink-light">
              {links.map(([name, to]) => (
                <li key={name}>
                  <Link to={to} className="hover:text-red hover:underline">{name}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      {/* Extra room at the bottom so the dark mode button never covers the last line. */}
      <p className="border-t border-ink/15 px-5 pb-20 pt-5 text-center text-sm text-ink-light sm:pb-5">© {new Date().getFullYear()} idolHire</p>
    </footer>
  );
}
