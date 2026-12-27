// A soft light follows the pointer across panels (see .shadow-hard in index.css). One listener for the whole app.
document.addEventListener(
  "pointermove",
  (e) => {
    const panel = e.target.closest?.(".shadow-hard, .shadow-hard-lg");
    if (!panel) return;
    const box = panel.getBoundingClientRect();
    panel.style.setProperty("--mx", `${e.clientX - box.left}px`);
    panel.style.setProperty("--my", `${e.clientY - box.top}px`);
  },
  { passive: true },
);
