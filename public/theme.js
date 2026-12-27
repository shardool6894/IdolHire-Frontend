// Runs before the page paints, so a saved dark choice never flashes light first.
(function () {
  var saved = null;
  try { saved = localStorage.getItem("theme"); } catch { /* storage blocked: follow the system */ }
  document.documentElement.dataset.theme = saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
})();
