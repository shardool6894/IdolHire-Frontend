// Runs before the page paints, so a saved choice never flashes the other theme first. Dark is the default.
(function () {
  var saved = null;
  try { saved = localStorage.getItem("theme"); } catch { /* storage blocked: use the default */ }
  var theme = saved === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === "dark" ? "#09090B" : "#FAFAFA";
})();
