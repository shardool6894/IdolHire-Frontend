import { useSyncExternalStore } from "react";

const root = () => document.documentElement;

function subscribe(onChange) {
  const watch = new MutationObserver(onChange);
  watch.observe(root(), { attributes: true, attributeFilter: ["data-theme"] });
  return () => watch.disconnect();
}

export const useTheme = () => useSyncExternalStore(subscribe, () => root().dataset.theme || "dark");

export function setTheme(theme) {
  root().dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#09090B" : "#FAFAFA");
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // storage blocked: the choice lasts until the page is reloaded
  }
}
