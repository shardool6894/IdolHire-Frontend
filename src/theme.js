import { useSyncExternalStore } from "react";

const root = () => document.documentElement;

function subscribe(onChange) {
  const watch = new MutationObserver(onChange);
  watch.observe(root(), { attributes: true, attributeFilter: ["data-theme"] });
  return () => watch.disconnect();
}

export const useTheme = () => useSyncExternalStore(subscribe, () => root().dataset.theme || "light");

export function setTheme(theme) {
  root().dataset.theme = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // storage blocked: the choice lasts until the page is reloaded
  }
}
