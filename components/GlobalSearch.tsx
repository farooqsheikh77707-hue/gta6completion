"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { cx } from "@/lib/cx";
import { PATHS } from "@/lib/paths";
import { displayName as categoryDisplayName } from "@/lib/display-name";
import { fill, ui } from "@/lib/ui";

/**
 * The command palette. Ctrl+K (or ⌘K) and `/` from anywhere.
 *
 * Built on the native <dialog> element, which supplies the focus trap, the
 * Escape handling and an inert background for free. Hand-rolling those is
 * where accessible dialogs usually go wrong.
 *
 * Spoilers: this component lives in the ROOT layout, outside the
 * ProgressProvider that holds the per-device spoiler setting, so it cannot
 * know whether the visitor has spoilers on. It therefore **always shows the
 * placeholder** for a spoiler-flagged result and never the real name. That is
 * a deliberate trade: the palette is slightly less useful to someone who has
 * opted into spoilers, and it cannot leak a story beat because of a context
 * boundary. /api/search returns both fields and says the caller must apply
 * this rule; the full /buscar page runs inside the provider and honours the
 * visitor's actual setting.
 */

type ApiResult = {
  id: string;
  name: string;
  placeholder: string | null;
  spoiler: boolean;
  kind: string;
  category: string | null;
  url: string;
};

const KIND_LABEL: Record<string, string> = ui.search.kinds;

/** Stable order, so results do not reshuffle between keystrokes. */
const KIND_ORDER = [
  "requirement",
  "mission",
  "collectible",
  "activity",
  "catalogue",
  "trophy",
];

export function GlobalSearch() {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ApiResult[]>([]);
  const [cursor, setCursor] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const show = useCallback(() => {
    setOpen(true);
    // showModal throws if already open, which can happen on a double trigger.
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    inputRef.current?.focus();
  }, []);

  const hide = useCallback(() => {
    setOpen(false);
    if (dialogRef.current?.open) dialogRef.current.close();
  }, []);

  /* Keyboard openers. */
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const isShortcut =
        (event.key === "k" || event.key === "K") &&
        (event.metaKey || event.ctrlKey);

      if (isShortcut) {
        event.preventDefault();
        show();
        return;
      }

      // `/` is only a shortcut when the visitor is not already typing.
      if (event.key === "/" && !isTypingTarget(event.target)) {
        event.preventDefault();
        show();
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show]);

  /*
   * Fetch, debounced, with the previous request abandoned.
   *
   * Nothing is set synchronously in the effect body: the "too short to
   * search" case is derived below rather than stored, and the loading flag is
   * raised inside the timeout. Resetting state in the body here would cause
   * the cascading renders react-hooks/set-state-in-effect warns about.
   */
  useEffect(() => {
    const term = query.trim();
    if (!open || term.length < 2) return;

    const controller = new AbortController();

    const timer = setTimeout(() => {
      setLoading(true);
      setFailed(false);

      fetch(`/api/search?q=${encodeURIComponent(term)}&limit=12`, {
        signal: controller.signal,
      })
        .then((response) => {
          if (!response.ok) throw new Error(String(response.status));
          return response.json();
        })
        .then((body) => {
          setResults(Array.isArray(body?.data?.results) ? body.data.results : []);
          setCursor(0);
          setLoading(false);
        })
        .catch((error) => {
          if (error instanceof Error && error.name === "AbortError") return;
          setFailed(true);
          setResults([]);
          setLoading(false);
        });
    }, 160);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, open]);

  // Derived, not stored: below two characters there is nothing to show, and
  // the last response for an earlier term must not linger.
  const term = query.trim();
  const searchable = term.length >= 2;

  const ordered = groupResults(searchable ? results : []);
  const flat = ordered.flatMap((group) => group.items);

  function go(result: ApiResult | undefined) {
    if (!result) return;
    hide();
    router.push(result.url);
  }

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((c) => Math.min(c + 1, Math.max(flat.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (flat.length > 0) go(flat[cursor]);
      else if (term !== "") {
        hide();
        router.push(`${PATHS.search}?q=${encodeURIComponent(term)}`);
      }
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={show}
        className="row-tap flex min-w-0 flex-1 items-center gap-2 rounded-full border border-line-strong bg-surface/70 px-4 text-sm text-muted transition-colors hover:border-accent hover:text-ink hover:shadow-[0_0_0_3px_var(--glow)] md:max-w-xs"
      >
        <SearchIcon />
        <span className="truncate">{ui.search.label}</span>
        <kbd className="ml-auto hidden shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] text-muted md:inline">
          Ctrl K
        </kbd>
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        aria-label={ui.search.ariaDialog}
        className={cx(
          "m-0 w-full max-w-xl rounded-card border border-line-strong bg-surface p-0 text-ink",
          // Centred near the top, where a palette belongs, and full-width on
          // a phone with a gutter.
          "fixed top-[8vh] left-1/2 max-h-[80vh] -translate-x-1/2",
          "w-[calc(100vw-2rem)] md:w-[36rem]",
          "backdrop:bg-black/60",
        )}
      >
        <div className="flex items-center gap-2 border-b border-line px-3 py-2">
          <SearchIcon />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder={ui.search.placeholder}
            aria-label={ui.search.ariaQuery}
            // 16px minimum, or iOS Safari zooms the whole page on focus.
            className="min-w-0 flex-1 bg-transparent py-1.5 text-base outline-none placeholder:text-muted"
          />
          <button
            type="button"
            onClick={hide}
            className="row-tap shrink-0 rounded px-2 text-xs text-muted hover:text-ink"
          >
            {ui.nav.close}
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto overscroll-contain p-2">
          {!searchable ? (
            <p className="px-2 py-3 text-sm text-muted">{ui.search.hint}</p>
          ) : failed ? (
            <p className="px-2 py-3 text-sm text-danger">
              {ui.search.unavailable}{" "}
              <a
                className="underline"
                href={`${PATHS.search}?q=${encodeURIComponent(term)}`}
              >
                {ui.search.openPage}
              </a>
              .
            </p>
          ) : loading && flat.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted">
              {ui.search.searching}
            </p>
          ) : flat.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted">{ui.search.noMatch}</p>
          ) : (
            <>
              {ordered.map((group) => (
                <section key={group.kind} className="mb-2">
                  <h2 className="px-2 py-1 text-[11px] font-semibold tracking-wide text-muted uppercase">
                    {KIND_LABEL[group.kind] ?? group.kind}
                  </h2>
                  <ul>
                    {group.items.map((item) => {
                      const index = flat.indexOf(item);
                      return (
                        <li key={`${item.kind}-${item.id}`}>
                          <button
                            type="button"
                            onClick={() => go(item)}
                            onMouseEnter={() => setCursor(index)}
                            aria-current={index === cursor ? "true" : undefined}
                            className={cx(
                              "row-tap flex w-full items-center gap-2 rounded px-2 text-left text-sm",
                              index === cursor
                                ? "bg-surface-2 text-ink"
                                : "text-muted hover:bg-surface-2 hover:text-ink",
                            )}
                          >
                            <span className="min-w-0 flex-1 truncate">
                              {displayName(item)}
                            </span>
                            {item.category ? (
                              <span className="shrink-0 text-[11px] text-muted">
                                {categoryLabel(item.category)}
                              </span>
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}

              <a
                href={`${PATHS.search}?q=${encodeURIComponent(term)}`}
                className="row-tap flex items-center rounded px-2 text-sm text-accent hover:underline"
              >
                {fill(ui.search.seeAll, { term })}
              </a>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}

/**
 * Never the real name for a spoiler-flagged result. See the note at the top:
 * this component cannot read the visitor's spoiler setting, so it redacts
 * unconditionally rather than guessing.
 */
function displayName(result: ApiResult): string {
  if (!result.spoiler) return result.name;
  return result.placeholder ?? ui.search.hidden;
}

/**
 * Category names the prose dictionary has no entry for. Keyed by the English
 * value the API sends, which is data, not a label.
 */
const EXTRA_CATEGORY_LABEL: Record<string, string> = {
  Trophies: ui.search.kinds.trophy,
};

/** A category or chapter name from the API, in Spanish. */
function categoryLabel(name: string): string {
  return (
    EXTRA_CATEGORY_LABEL[name] ??
    categoryDisplayName(name.replace(/^Chapter (\d+):/, "Capítulo $1:"))
  );
}

function groupResults(
  results: ApiResult[],
): { kind: string; items: ApiResult[] }[] {
  const byKind = new Map<string, ApiResult[]>();

  for (const result of results) {
    const list = byKind.get(result.kind);
    if (list) list.push(result);
    else byKind.set(result.kind, [result]);
  }

  const known = KIND_ORDER.filter((kind) => byKind.has(kind));
  const unknown = [...byKind.keys()].filter(
    (kind) => !KIND_ORDER.includes(kind),
  );

  return [...known, ...unknown].map((kind) => ({
    kind,
    items: byKind.get(kind) ?? [],
  }));
}

/** True when the keystroke belongs to whatever the visitor is typing into. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="9" cy="9" r="5.5" />
      <path d="m13 13 4 4" strokeLinecap="round" />
    </svg>
  );
}
