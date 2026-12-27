import { Link, NavLink } from "react-router-dom";
import Logo from "./Logo.jsx";

const button = "button-brutal inline-block border border-line bg-cream-light px-4 py-2 font-semibold text-ink";
const page = ({ isActive }) => `py-2 font-medium hover:underline ${isActive ? "underline decoration-red decoration-2 underline-offset-8" : ""}`;

// Header of the public pages: home and About.
export default function SiteHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 py-6">
      <Link to="/"><Logo /></Link>
      <nav className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <NavLink to="/about" className={page}>About</NavLink>
        <Link to="/#faq" className="py-2 font-medium hover:underline">FAQ</Link>
        <Link to="/recruiter/auth" className={button}>Recruiter log in</Link>
        <Link to="/candidate/auth" className={button}>Candidate log in</Link>
      </nav>
    </header>
  );
}
