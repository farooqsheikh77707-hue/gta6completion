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
      aria-label={next === "light" ? "Cambiar al tema claro" : "Cambiar al tema oscuro"}
      className="row-tap flex w-11 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:border-accent hover:text-ink"
    >
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

/*
 * Drawn, not typed.
 *
 * This used to be the characters ☀ and ☾. On Windows those resolve to Segoe UI
 * Emoji, which paints ☀ as a full-colour orange sun — so the least important
 * control in the header rendered as the only solid block of colour on the
 * page, reading like a primary button. It only showed up in a screenshot;
 * the markup looked innocent.
 *
 * currentColor, so both icons take the button's own muted-to-ink transition.
 */
function SunIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[1.125rem] w-[1.125rem]"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[1.125rem] w-[1.125rem]"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z" />
    </svg>
  );
}

/**
 * Runs before first paint so a light-theme user never sees a dark flash.
 * Inline on purpose: a deferred script would paint the wrong theme first.
 */
export const themeInitScript = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}}catch(e){}`;
