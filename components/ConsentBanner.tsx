"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import {
  CONSENT_REOPEN_EVENT,
  clearConsent,
  consentServerSnapshot,
  consentSnapshot,
  subscribeConsent,
  writeConsent,
} from "@/lib/consent";
import { DATE_LOCALE } from "@/lib/locale";
import { PATHS } from "@/lib/paths";
import { ADS_ENABLED } from "@/lib/site-config";
import { fill, ui } from "@/lib/ui";

const COPY = ui.consent;

/**
 * The cookie notice.
 *
 * Both buttons are the same size, weight and prominence on purpose. A notice
 * where accepting is a filled pink button and refusing is grey six-point text
 * is the pattern regulators single out, and it is also simply dishonest about
 * how little rejecting costs you here — which, on this site, is nothing at all.
 *
 * It renders nothing until mounted. The stored choice lives in local storage,
 * which the server cannot see, so a server-rendered banner would flash on
 * screen for every returning visitor who already answered. Returning nothing on
 * the first paint and deciding on the client is the only arrangement where the
 * notice appears exactly when it should.
 *
 * Not focus-trapping, and not `role="dialog"`. Nothing behind it is disabled
 * and the reader can ignore it and carry on reading, so trapping focus would
 * claim a modality the component does not have.
 */
export function ConsentBanner() {
  const choice = useSyncExternalStore(
    subscribeConsent,
    consentSnapshot,
    consentServerSnapshot,
  );

  // Reopening is transient interface state, not something stored, so it stays
  // in useState. The setter runs inside the listener rather than in the effect
  // body, which is both the lint rule and the honest shape: the state changes
  // when the event arrives, not when the component mounts.
  const [reopened, setReopened] = useState(false);

  useEffect(() => {
    const reopen = () => setReopened(true);
    window.addEventListener(CONSENT_REOPEN_EVENT, reopen);

    return () => window.removeEventListener(CONSENT_REOPEN_EVENT, reopen);
  }, []);

  const choose = useCallback((allow: boolean) => {
    /*
     * Ads are only ever granted when ads actually exist. Consent has to be
     * specific to a purpose that is in play: banking an "ads: true" today,
     * from a reader who was shown a notice about visit counting, would mean
     * AdSense inherited permission nobody knowingly gave it. When ads go live
     * the copy below gains the advertising sentence and CONSENT_VERSION bumps,
     * so everyone is asked again about the thing they are actually agreeing to.
     */
    writeConsent({ analytics: allow, ads: allow && ADS_ENABLED });
    setReopened(false);
  }, []);

  // undefined is "local storage has not been read yet", which is what the
  // server and the hydrating first paint both see. Rendering nothing then is
  // what stops the notice flashing at a reader who answered months ago.
  if (choice === undefined) return null;
  if (choice !== null && !reopened) return null;

  return (
    <div
      role="region"
      aria-label={COPY.region}
      className="fixed inset-x-0 z-50 border-t border-line bg-surface px-4 py-4 shadow-lg"
      style={{ bottom: "var(--bottom-nav-h, 0px)" }}
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3">
        <div>
          <p className="font-display text-base text-ink">{COPY.heading}</p>
          <p className="mt-1 text-sm text-muted">
            {ADS_ENABLED ? COPY.bodyWithAds : COPY.bodyAnalytics}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => choose(true)}
            className="row-tap rounded bg-accent px-4 text-sm font-semibold text-bg transition-colors hover:bg-accent-strong"
          >
            {COPY.accept}
          </button>
          <button
            type="button"
            onClick={() => choose(false)}
            className="row-tap rounded border border-line px-4 text-sm font-semibold text-ink transition-colors hover:border-accent"
          >
            {COPY.reject}
          </button>
          <Link
            href={PATHS.cookies}
            className="ml-auto text-xs text-muted underline hover:text-ink"
          >
            {COPY.more}
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * The reader's current choice, and a control to change it.
 *
 * Lives on the cookie policy. Withdrawing consent has to be as easy as giving
 * it, and "clear your browser's site data" is not as easy — it also throws away
 * the tracker's progress, which is a steep price for changing your mind about a
 * visit counter.
 */
export function ConsentChoicePanel() {
  const choice = useSyncExternalStore(
    subscribeConsent,
    consentSnapshot,
    consentServerSnapshot,
  );

  const change = useCallback(() => {
    // clearConsent announces the change, so the subscription above updates
    // this panel. Nothing needs to be mirrored into local state.
    clearConsent();
    window.dispatchEvent(new Event(CONSENT_REOPEN_EVENT));
  }, []);

  // Same reason as the banner: the answer is in local storage, so there is
  // nothing honest to render until the client has read it.
  if (choice === undefined) return null;

  const status =
    choice === null
      ? COPY.statusNone
      : choice.analytics
        ? COPY.statusAccepted
        : COPY.statusRejected;

  const when =
    choice !== null && choice.at !== ""
      ? fill(COPY.statusWhen, {
          date: new Date(choice.at).toLocaleDateString(DATE_LOCALE, {
            year: "numeric",
            month: "long",
            day: "numeric",
          }),
        })
      : "";

  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <p className="text-sm font-semibold text-ink">{COPY.changeHeading}</p>
      <p className="mt-1 text-sm text-muted">
        {status}
        {when === "" ? null : <span className="block">{when}</span>}
      </p>
      <button
        type="button"
        onClick={change}
        className="row-tap mt-3 rounded border border-line px-3 text-sm font-semibold text-ink transition-colors hover:border-accent"
      >
        {COPY.change}
      </button>
      <p className="mt-1 text-xs text-muted/70">{COPY.changeHint}</p>
    </div>
  );
}
