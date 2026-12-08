/**
 * Consent state for the only two things on this site that can set a cookie:
 * Google Tag Manager (measurement, live now) and AdSense (advertising, later).
 *
 * Everything the tracker itself does — your progress, your playthroughs, the
 * theme, the spoiler setting — runs on local storage and IndexedDB and is not
 * covered here. None of it is a cookie, none of it leaves the device, and none
 * of it needs permission to work. See app/(static)/cookies/page.tsx, which
 * lists every key by name.
 *
 * Three decisions worth knowing about.
 *
 * First, the default is denied everywhere, with no region branch. Consent Mode
 * lets you deny only in the EEA and grant elsewhere, which would measure more
 * of Latin America out of the box. It is not used: the audience is
 * Spanish-speaking across both, the cookie policy already promises that nothing
 * is set "hasta que tú elijas" without naming a region, and a rule that holds
 * everywhere is one the privacy page can state in a single sentence that stays
 * true. Denying globally costs traffic data and buys a policy that is not
 * conditional on where a reader happens to be.
 *
 * Second, the shape is granular (analytics and ads separately) while the banner
 * only offers accept-all and reject-all. That is deliberate: the stored value
 * can grow a per-purpose UI later without a migration, and a reader who
 * accepted today does not get re-prompted because the schema changed. `v`
 * exists for the case where it does have to change.
 *
 * Third, the timestamp. Consent has to be datable to be worth anything — "we
 * had permission" is not a defence unless you can say from when. It is stored
 * alongside the choice and never sent anywhere.
 */

export const CONSENT_KEY = "gta6-consent";

/** Bump only on a change that genuinely invalidates a stored choice. */
export const CONSENT_VERSION = 1;

export type ConsentChoice = {
  v: number;
  /** Measurement: Google Tag Manager and whatever it loads. */
  analytics: boolean;
  /** Advertising and personalisation: AdSense, once it is switched on. */
  ads: boolean;
  /** ISO timestamp of the moment the reader chose. */
  at: string;
};

/** The Google Consent Mode v2 signals, in the spelling Google expects. */
type GoogleConsentState = {
  ad_storage: "granted" | "denied";
  ad_user_data: "granted" | "denied";
  ad_personalization: "granted" | "denied";
  analytics_storage: "granted" | "denied";
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * The inline script that sets the Consent Mode defaults.
 *
 * This has to run before gtm.js executes, which is why it is injected into
 * <head> as a blocking inline script rather than imported by a component. If
 * GTM loaded first, a tag could fire once with no consent signal at all, and
 * that single unconsented hit is the whole thing this is meant to prevent.
 *
 * It also replays a stored choice immediately, so somebody who accepted on a
 * previous visit is measured on their first page view rather than from their
 * second. `wait_for_update` gives the replay a window to land before tags give
 * up waiting; 500ms is Google's own suggested value and is not a timeout a
 * reader ever perceives, because nothing is blocked on it visually.
 *
 * Written as one compact line for the same reason as themeInitScript: it ships
 * on all 772 pages, and a formatted version costs bytes on every one of them.
 */
export const consentInitScript =
  `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}` +
  `window.gtag=gtag;` +
  `gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});` +
  `try{var c=JSON.parse(localStorage.getItem('${CONSENT_KEY}')||'null');` +
  `if(c&&c.v===${CONSENT_VERSION}){gtag('consent','update',{` +
  `ad_storage:c.ads?'granted':'denied',ad_user_data:c.ads?'granted':'denied',` +
  `ad_personalization:c.ads?'granted':'denied',analytics_storage:c.analytics?'granted':'denied'});}}catch(e){}`;

/**
 * The GTM container bootstrap, which also loads the container.
 *
 * Two things here were learned the hard way, and both are the reason this is a
 * string of JavaScript rather than a tidy JSX <script async src=…>.
 *
 * The first is the `gtm.start` push. Google's own snippet does it; the pasted
 * install this was built from omitted it. GTM's Initialization and Container
 * Loaded triggers key off the `gtm.js` event, so a container without it loads
 * but never fires anything bound to those triggers — indistinguishable from a
 * wrong container id, and far harder to diagnose.
 *
 * The second is why the <script> element is created here in code instead of
 * being written in the layout. It WAS written in the layout, as
 * `<script async src="…gtm.js">` placed after the consent script, and the
 * built HTML came out with the container hoisted to byte 2376 and the consent
 * defaults left at byte 4995 — Next lifts async script elements to the top of
 * <head> along with its own chunks. Document order stopped being execution
 * order, and an async script executes the moment it has downloaded, so a warm
 * cache could have run the container before anything denied it. The source
 * looked correct and the shipped bytes were not.
 *
 * Injecting the element from inside this script restores the guarantee by
 * making it program order within a single inline script, which nothing can
 * reorder. This is also, not coincidentally, exactly what Google's official
 * snippet has always done. The cost is that Next cannot preload the container;
 * correctness is worth more than the few milliseconds.
 */
export function gtmLoaderScript(containerId: string): string {
  // JSON.stringify rather than interpolating into a quoted literal, so a
  // malformed id can only ever be a broken container, never injected code.
  const id = JSON.stringify(containerId);

  return (
    `dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});` +
    `(function(d,s){var f=d.getElementsByTagName(s)[0],j=d.createElement(s);` +
    `j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+${id};` +
    `f.parentNode.insertBefore(j,f);})(document,'script');`
  );
}

/** The event a "change your choice" control dispatches to reopen the banner. */
export const CONSENT_REOPEN_EVENT = "gta6:consent-reopen";

/** The event fired after a choice is stored, so other UI can react. */
export const CONSENT_CHANGE_EVENT = "gta6:consent-change";

function toGoogleState(choice: ConsentChoice): GoogleConsentState {
  const ads = choice.ads ? "granted" : "denied";

  return {
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
    analytics_storage: choice.analytics ? "granted" : "denied",
  };
}

/**
 * The reader's stored choice, or null if they have not made one.
 *
 * Null is the signal to show the banner. A stored choice from an older schema
 * also reads as null, which re-prompts rather than guessing — the safe
 * direction, since guessing wrong here means setting a cookie nobody allowed.
 */
export function readConsent(): ConsentChoice | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (raw === null) return null;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;

    const choice = parsed as Partial<ConsentChoice>;
    if (choice.v !== CONSENT_VERSION) return null;
    if (typeof choice.analytics !== "boolean") return null;
    if (typeof choice.ads !== "boolean") return null;

    return {
      v: CONSENT_VERSION,
      analytics: choice.analytics,
      ads: choice.ads,
      at: typeof choice.at === "string" ? choice.at : "",
    };
  } catch {
    // A browser with storage blocked gets the banner every visit. Annoying,
    // and still better than treating an unreadable store as permission.
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* The external store the UI subscribes to                                    */
/* -------------------------------------------------------------------------- */

/*
 * Local storage is an external system, so the components read it through
 * useSyncExternalStore rather than copying it into state inside an effect.
 * That is not only React 19's rule — it is what removes the flash. A snapshot
 * of `undefined` means "nobody has looked yet", which is what the server and
 * the hydrating first paint both see, so a returning visitor who accepted
 * months ago never watches the banner appear and vanish again.
 *
 * The snapshot has to be cached. useSyncExternalStore compares snapshots by
 * identity and re-renders until two agree, so a getSnapshot that parsed JSON
 * into a fresh object on every call would spin forever.
 */
let snapshot: ConsentChoice | null | undefined = undefined;

/** The current choice: an object, null for "asked and declined to say", or
 *  undefined for "not read yet". */
export function consentSnapshot(): ConsentChoice | null | undefined {
  if (snapshot === undefined && typeof window !== "undefined") {
    snapshot = readConsent();
  }

  return snapshot;
}

/** Always undefined: the server cannot see local storage, and must not guess. */
export function consentServerSnapshot(): undefined {
  return undefined;
}

export function subscribeConsent(onChange: () => void): () => void {
  const refresh = () => {
    snapshot = readConsent();
    onChange();
  };

  window.addEventListener(CONSENT_CHANGE_EVENT, refresh);

  return () => window.removeEventListener(CONSENT_CHANGE_EVENT, refresh);
}

function announce(choice: ConsentChoice | null): void {
  snapshot = choice;

  try {
    window.dispatchEvent(
      new CustomEvent<ConsentChoice | null>(CONSENT_CHANGE_EVENT, {
        detail: choice,
      }),
    );
  } catch {
    // CustomEvent is everywhere this site supports; belt and braces.
  }
}

/**
 * Store a choice, tell Google about it, and tell the rest of the page.
 *
 * The consent update is pushed even if writing to storage throws, because the
 * reader's decision should hold for this page view whether or not it can be
 * remembered for the next one.
 */
export function writeConsent(choice: {
  analytics: boolean;
  ads: boolean;
}): ConsentChoice {
  const stored: ConsentChoice = {
    v: CONSENT_VERSION,
    analytics: choice.analytics,
    ads: choice.ads,
    at: new Date().toISOString(),
  };

  if (typeof window === "undefined") return stored;

  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(stored));
  } catch {
    // Private windows and blocked storage. Nothing to do but carry on.
  }

  pushConsentUpdate(stored);
  announce(stored);

  return stored;
}

/** Hand a stored choice to Google Consent Mode. */
export function pushConsentUpdate(choice: ConsentChoice): void {
  if (typeof window === "undefined") return;

  try {
    // Uses the gtag defined by consentInitScript, so the pushed value is a real
    // arguments object — the shape GTM's consent API reads. Falls back to a
    // direct push when GTM is switched off, which keeps this callable in tests.
    if (window.gtag) {
      window.gtag("consent", "update", toGoogleState(choice));
      return;
    }

    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push(["consent", "update", toGoogleState(choice)]);
  } catch {
    // Measurement must never take the page down.
  }
}

/**
 * Forget the stored choice, so the banner asks again.
 *
 * Withdrawing has to be as easy as giving, so this is wired to a control on the
 * cookie policy and in the footer. It does not revoke cookies Google has
 * already set — only the browser can delete those, which is why the cookie page
 * explains how.
 */
export function clearConsent(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(CONSENT_KEY);
  } catch {
    // Nothing stored means nothing to clear.
  }

  pushConsentUpdate({ v: CONSENT_VERSION, analytics: false, ads: false, at: "" });
  announce(null);
}

/** True when the reader has allowed measurement. Used by lib/analytics.ts. */
export function analyticsAllowed(): boolean {
  return readConsent()?.analytics === true;
}
