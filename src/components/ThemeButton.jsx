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

export default function ThemeButton() {
  const dark = useTheme() === "dark";
  return (
    <button
      type="button"
      onClick={(e) => wipeTo(dark ? "light" : "dark", e.currentTarget)}
      aria-pressed={dark}
      className="button-brutal fixed bottom-4 right-4 z-40 border border-line bg-cream-light px-4 py-2 text-sm font-semibold text-ink"
    >
      {dark ? "Light mode" : "Dark mode"}
    </button>
  );
}
