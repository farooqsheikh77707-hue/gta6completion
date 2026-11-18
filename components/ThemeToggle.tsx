"use client";

import { useSyncExternalStore } from "react";

export const THEME_KEY = "gta6-theme";

const THEME_EVENT = "gta6-theme-change";

type Theme = "dark" | "light";

/**
 * The applied theme lives on <html data-theme>, not in React state, so the
 * inline script below can set it before first paint. React subscribes to it as
 * an external store, which keeps the server and client first render in step
 * without a setState-in-effect.
 */
function subscribe(onChange: () => void): () => void {
  window.addEventListener(THEME_EVENT, onChange);
  return () => window.removeEventListener(THEME_EVENT, onChange);
}

function getSnapshot(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/** Dark is the default, and the markup is server-rendered dark. */
function getServerSnapshot(): Theme {
  return "dark";
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const next: Theme = theme === "dark" ? "light" : "dark";

  function apply() {
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // A theme we cannot remember is not worth an error.
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  return (
    <button
      type="button"
      onClick={apply}
      aria-label={`Switch to ${next} theme`}
      className="row-tap w-11 rounded border border-line text-sm text-muted transition-colors hover:text-ink"
    >
      <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
    </button>
  );
}

/**
 * Runs before first paint so a light-theme user never sees a dark flash.
 * Inline on purpose: a deferred script would paint the wrong theme first.
 */
export const themeInitScript = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}}catch(e){}`;
