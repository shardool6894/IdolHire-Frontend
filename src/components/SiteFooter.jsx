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
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-6 py-12 sm:grid-cols-2 lg:px-10 lg:grid-cols-[2fr_1fr_1fr_1fr]">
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
                  <Link to={to} className="hover:text-ink hover:underline">{name}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className="border-t border-line px-6 py-5 text-center text-sm text-muted">© {new Date().getFullYear()} idolHire</p>
    </footer>
  );
}
