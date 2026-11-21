/**
 * Cookieless, provider-agnostic event logging. No personal data, ever:
 * only the event name and small numeric/boolean/enum properties.
 *
 * It writes to whichever cookieless provider is present on the page:
 *   - Plausible, loaded when NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set
 *   - Vercel Analytics, if the <Analytics /> component is ever added
 * With neither present every call is a no-op, so nothing here can break a page.
 */

export type AnalyticsEvent =
  | "tracker_opened"
  | "item_checked"
  | "item_unchecked"
  | "category_completed"
  | "progress_exported"
  | "progress_imported"
  | "share_created"
  | "share_viewed"
  | "returning_visitor"
  | "save_failed"
  /**
   * Carries the number of results only. The query itself is the user's own
   * text and is never sent — `sanitise` would pass a string through, so this
   * is a rule about the call site, not something the type can enforce.
   */
  | "search_performed"
  /** Carries the number of playthroughs, never their names. */
  | "playthrough_created"
  | "playthrough_switched"
  /** The streamer overlay was loaded. Carries the theme only. */
  | "overlay_opened";

export type EventProps = Record<string, string | number | boolean>;

type PlausibleFn = (
  event: string,
  options?: { props?: EventProps },
) => void;

type VercelAnalyticsFn = (
  command: "event",
  payload: { name: string; data?: EventProps },
) => void;

declare global {
  interface Window {
    plausible?: PlausibleFn;
    va?: VercelAnalyticsFn;
  }
}

/**
 * Drop anything that is not a primitive, so an object carrying item names or
 * other user-shaped data can never be sent by accident.
 */
function sanitise(props?: EventProps): EventProps | undefined {
  if (!props) return undefined;

  const safe: EventProps = {};
  for (const [key, value] of Object.entries(props)) {
    const type = typeof value;
    if (type === "string" || type === "number" || type === "boolean") {
      safe[key] = value;
    }
  }

  return Object.keys(safe).length > 0 ? safe : undefined;
}

export function track(event: AnalyticsEvent, props?: EventProps): void {
  if (typeof window === "undefined") return;

  const data = sanitise(props);

  try {
    window.plausible?.(event, data ? { props: data } : undefined);
    window.va?.("event", { name: event, data });
  } catch {
    // Analytics must never take the page down.
  }
}
