import { Link, NavLink } from "react-router-dom";
import Logo from "./Logo.jsx";
import ThemeButton from "./ThemeButton.jsx";

const quiet = ({ isActive }) => `hidden text-sm transition-colors hover:text-ink sm:block ${isActive ? "text-ink" : "text-ink-light"}`;
const secondary = "button-brutal inline-block rounded-md border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-cream-light";

// Header of the public pages: home and About. About and FAQ are also in the footer, so phones only get the log-in links here.
export default function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-6 py-3 sm:py-2 lg:px-10">
        <Link to="/" aria-label="idolHire home" className="order-1 mr-auto sm:mr-0">
          <Logo />
        </Link>
        <nav className="order-3 flex w-full items-center gap-x-5 sm:order-2 sm:ml-auto sm:w-auto" aria-label="Main">
          <NavLink to="/about" className={quiet}>About</NavLink>
          <Link to="/#faq" className="hidden text-sm text-ink-light transition-colors hover:text-ink sm:block">FAQ</Link>
          <span className="hidden h-4 w-px bg-line sm:block" aria-hidden="true" />
          <Link to="/candidate/auth" className={secondary}>Candidate log in</Link>
          <Link to="/recruiter/auth" className="text-sm text-ink-light transition-colors hover:text-ink">Recruiter log in</Link>
        </nav>
        <div className="order-2 sm:order-3">
          <ThemeButton />
        </div>
      </div>
    </header>
  );
}
