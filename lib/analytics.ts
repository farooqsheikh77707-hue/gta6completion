/**
 * Provider-agnostic event logging. No personal data, ever: only the event name
 * and small numeric/boolean/enum properties.
 *
 * It writes to whichever provider is present on the page:
 *   - Plausible, loaded when NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set (cookieless)
 *   - Vercel Analytics, if the <Analytics /> component is ever added (cookieless)
 *   - Google Tag Manager's dataLayer, when GTM_ENABLED (NOT cookieless)
 * With none present every call is a no-op, so nothing here can break a page.
 *
 * The dataLayer push is not gated on consent, and that is the considered
 * choice rather than an oversight. Consent Mode governs *storage*, not
 * measurement: with `analytics_storage` denied — the default for everyone who
 * has not answered the banner — GA4 drops the event's identifiers and keeps no
 * cookie, so what reaches Google is an anonymous count. Gating the push as well
 * would be gating the wrong layer, and it would also be inconsistent, because
 * the container collects its own page_view the same cookieless way and no
 * amount of restraint in this file changes that. The honest line, and the one
 * the banner and the cookie policy both now draw, is that nothing is *stored*
 * or *linked to you* until you say yes.
 *
 * What does need care is the payload, and that is what `sanitise` is for. An
 * anonymous count of `item_checked` is fine. An anonymous count carrying a
 * playthrough's name would not be, and the type system cannot stop a caller
 * passing one — see the notes on `search_performed` and `playthrough_created`.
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

    /*
     * GTM reads `event` to match a trigger, so the name goes under that key
     * and the properties are spread alongside it rather than nested. A nested
     * object would need a separate dataLayer variable per property defined by
     * hand in the GTM UI, which is a config step that silently does not exist
     * until somebody remembers to do it.
     *
     * Only pushed when the container created the dataLayer. Creating it here
     * would queue events that nothing ever drains, which leaks a little memory
     * on every interaction for no benefit.
     */
    if (window.dataLayer !== undefined) {
      window.dataLayer.push({ event, ...data });
    }
  } catch {
    // Analytics must never take the page down.
  }
}
