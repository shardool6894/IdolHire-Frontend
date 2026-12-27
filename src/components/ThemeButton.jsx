import { setTheme, useTheme } from "../theme.js";

// The new theme spreads in a circle from the button. Browsers without view transitions, and people who asked
// for less motion, get an instant switch.
function wipeTo(theme, button) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    setTheme(theme);
    return;
  }
  const box = button.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document
    .startViewTransition(() => setTheme(theme))
    .ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 600, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {}); // the browser skipped the animation; the theme has still changed
}

const Sun = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const Moon = (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
);

// An icon toggle. In the header of the public pages it sits inline; on every other page `floating` pins it to the corner.
export default function ThemeButton({ floating = false }) {
  const dark = useTheme() === "dark";
  return (
    <button
      type="button"
      onClick={(e) => wipeTo(dark ? "light" : "dark", e.currentTarget)}
      aria-pressed={dark}
      aria-label="Dark mode"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={`button-brutal flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-light hover:text-ink ${
        floating ? "fixed bottom-4 right-4 z-40 bg-cream-light" : ""
      }`}
    >
      {dark ? Sun : Moon}
    </button>
  );
}
