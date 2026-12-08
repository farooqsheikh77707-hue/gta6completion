import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CONSENT_KEY,
  CONSENT_VERSION,
  clearConsent,
  consentInitScript,
  gtmLoaderScript,
  readConsent,
  writeConsent,
} from "@/lib/consent";
import { GTM_CONTAINER_ID } from "@/lib/site-config";

/**
 * Guards the cookie consent path.
 *
 * The thing being protected here is narrow and absolute: nothing may be stored
 * in a reader's browser, and nothing may be linked to them, until they have
 * said yes. That is a promise made in Spanish on two pages, and it is the kind
 * of promise that breaks silently — a reordered script tag, a default flipped
 * from denied to granted, a fifth consent signal Google adds later that nobody
 * sets. None of those show up as a failing page or a visible bug. They show up
 * as a regulator's letter, or an AdSense rejection, months later.
 *
 * So most of what follows asserts on source text rather than behaviour. That is
 * deliberate. The ordering of two script tags in <head> is not observable from
 * a unit test, and it is the single most important property in the file.
 */

const layout = readFileSync(join(process.cwd(), "app", "layout.tsx"), "utf8");

/** The four signals Consent Mode v2 requires. v1 had only the first two. */
const V2_SIGNALS = [
  "ad_storage",
  "analytics_storage",
  "ad_user_data",
  "ad_personalization",
] as const;

type Store = Map<string, string>;

function installFakeWindow(store: Store): void {
  const fake = {
    localStorage: {
      getItem: (key: string): string | null => store.get(key) ?? null,
      setItem: (key: string, value: string): void => void store.set(key, value),
      removeItem: (key: string): void => void store.delete(key),
    },
    dataLayer: [] as unknown[],
    dispatchEvent: (): boolean => true,
  };

  (globalThis as { window?: unknown }).window = fake;
}

describe("consent defaults", () => {
  it("denies every Consent Mode v2 signal before anything loads", () => {
    const defaults = consentInitScript.slice(
      consentInitScript.indexOf("'default'"),
      consentInitScript.indexOf("'update'"),
    );

    expect(defaults).not.toBe("");

    for (const signal of V2_SIGNALS) {
      expect(
        defaults,
        `${signal} is not denied by default — it must be`,
      ).toContain(`${signal}:'denied'`);
    }

    // Nothing may be granted in the defaults block, whatever it is called.
    expect(defaults).not.toContain("'granted'");
  });

  it("sets the defaults before it replays a stored choice", () => {
    // Order is the property, not presence. An update that lands before the
    // default would be overwritten by it, silently re-denying a reader who
    // had accepted — and the page would look perfectly fine.
    expect(consentInitScript.indexOf("'default'")).toBeLessThan(
      consentInitScript.indexOf("'update'"),
    );
  });

  it("only replays a choice written by the current schema", () => {
    expect(consentInitScript).toContain(`c.v===${CONSENT_VERSION}`);
  });

  it("reads the same storage key the rest of the module writes", () => {
    expect(consentInitScript).toContain(CONSENT_KEY);
  });

  it("cannot throw on a browser with storage blocked", () => {
    // A private window that denies localStorage must not take out the page.
    expect(consentInitScript).toContain("try{");
    expect(consentInitScript).toContain("catch(e){}");
  });
});

describe("the GTM install", () => {
  it("denies consent before the container is even requested", () => {
    /*
     * Asserted on the concatenated string the layout actually emits, not on
     * the order of two tags in the source. That distinction is the whole
     * lesson of this test.
     *
     * The first version of this install wrote the container as a JSX
     * <script async src="…gtm.js"> placed after the consent script, and this
     * test checked their positions in layout.tsx and passed. The built HTML
     * put the container at byte 2376 and the consent defaults at 4995,
     * because Next hoists async script elements to the top of <head>. An
     * async script executes as soon as it has downloaded, so the guarantee
     * the policy pages make in Spanish was, on a warm cache, not a guarantee.
     *
     * Both now live in one inline script, so this comparison is over the real
     * execution order and cannot be undone by a build step.
     */
    const emitted = consentInitScript + gtmLoaderScript(GTM_CONTAINER_ID);

    const denied = emitted.indexOf("'default'");
    const requested = emitted.indexOf("googletagmanager.com");

    expect(denied).toBeGreaterThan(-1);
    expect(requested).toBeGreaterThan(-1);
    expect(denied).toBeLessThan(requested);
  });

  it("never names the container host in markup Next could hoist", () => {
    // The host may reach the page only through gtmLoaderScript, which creates
    // the element in code. The moment it appears as a src attribute in JSX,
    // the ordering above is at the mercy of the framework's resource
    // hoisting — which is exactly how this went wrong the first time.
    expect(layout).not.toContain("googletagmanager");
    expect(layout).toContain("gtmLoaderScript");
  });

  it("fires the gtm.js event, so trigger-bound tags work at all", () => {
    // Omitted by the snippet this was built from. Without it the container
    // loads but Initialization and Container Loaded triggers never fire,
    // which is indistinguishable from a wrong container id.
    const loader = gtmLoaderScript(GTM_CONTAINER_ID);

    expect(loader).toContain("gtm.start");
    expect(loader).toContain("event:'gtm.js'");
    expect(loader).toContain(GTM_CONTAINER_ID);
  });

  it("cannot be made to inject code through the container id", () => {
    // The id is a constant today, so this guards the mechanism rather than a
    // live risk: a quote in the id must not be able to close the string it
    // sits in and run as script.
    // The property is containment, not absence: the id lands inside a JSON
    // string literal, so whatever it holds stays data. Checked by pulling the
    // literal back out of the emitted source and parsing it.
    for (const hostile of [
      `GTM-X';alert(1);'`,
      'GTM-X";alert(1);"',
      "GTM-X\\",
      "GTM-X\n;alert(1)",
    ]) {
      const emitted = gtmLoaderScript(hostile);
      const start = emitted.indexOf("?id='+") + "?id='+".length;
      const literal = emitted.slice(start, emitted.indexOf(";f.parentNode"));

      expect(JSON.parse(literal), `${hostile} did not survive as data`).toBe(
        hostile,
      );
    }
  });

  it("has no noscript iframe, which would bypass consent entirely", () => {
    // Google's stock install includes one. It cannot read Consent Mode, so it
    // would measure precisely the readers who were never able to answer.
    const noscript = /<noscript>[\s\S]*?googletagmanager[\s\S]*?<\/noscript>/;
    expect(layout).not.toMatch(noscript);
    expect(layout).not.toContain("ns.html");
  });

  it("is disclosed to the HTML audit, which otherwise rejects the host", () => {
    const audit = readFileSync(
      join(process.cwd(), "scripts", "audit-html.ts"),
      "utf8",
    );

    // Paired deliberately: the host is only allowed out because the policy
    // pages name it. If the container is ever removed, this should fail and
    // send somebody to delete the allowlist entry too.
    if (GTM_CONTAINER_ID !== "") {
      expect(audit).toContain("googletagmanager.com");
    }
  });

  it("uses a container id of the shape Google issues", () => {
    expect(GTM_CONTAINER_ID).toMatch(/^GTM-[A-Z0-9]+$/);
  });
});

describe("the stored choice", () => {
  let store: Store;

  beforeEach(() => {
    store = new Map();
    installFakeWindow(store);
  });

  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("is absent until the reader answers", () => {
    expect(readConsent()).toBeNull();
  });

  it("round-trips an acceptance, with a date", () => {
    const written = writeConsent({ analytics: true, ads: false });

    expect(written.analytics).toBe(true);
    expect(Number.isNaN(Date.parse(written.at))).toBe(false);

    const read = readConsent();
    expect(read?.analytics).toBe(true);
    expect(read?.ads).toBe(false);
  });

  it("round-trips a refusal as a real answer, not as absence", () => {
    // A reader who said no must not be asked again on every page view.
    writeConsent({ analytics: false, ads: false });

    const read = readConsent();
    expect(read).not.toBeNull();
    expect(read?.analytics).toBe(false);
  });

  it("re-prompts rather than guessing when the stored value is unusable", () => {
    for (const bad of [
      "not json",
      "null",
      "{}",
      '{"v":1}',
      '{"v":1,"analytics":"yes","ads":false}',
      `{"v":${CONSENT_VERSION + 1},"analytics":true,"ads":true}`,
    ]) {
      store.set(CONSENT_KEY, bad);
      expect(readConsent(), `${bad} should not read as consent`).toBeNull();
    }
  });

  it("clears back to unanswered, and re-denies as it goes", () => {
    writeConsent({ analytics: true, ads: true });
    clearConsent();

    expect(readConsent()).toBeNull();

    const pushes = (globalThis as { window: { dataLayer: unknown[] } }).window
      .dataLayer;
    const last = pushes.at(-1) as [string, string, Record<string, string>];

    expect(last[1]).toBe("update");
    for (const signal of V2_SIGNALS) {
      expect(last[2][signal]).toBe("denied");
    }
  });

  it("never stores anything that could identify the reader", () => {
    writeConsent({ analytics: true, ads: true });

    const raw = store.get(CONSENT_KEY) ?? "";
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    // Four keys, all of them a flag, a version or a timestamp. If a future
    // edit adds an id of any kind to this record, it stops being a record of
    // a decision and starts being a tracker in its own right.
    expect(Object.keys(parsed).sort()).toEqual(["ads", "analytics", "at", "v"]);
  });
});

describe("the banner", () => {
  const banner = readFileSync(
    join(process.cwd(), "components", "ConsentBanner.tsx"),
    "utf8",
  );

  it("gives refusing the same weight as accepting", () => {
    /*
     * Not a style preference. A notice where accepting is a filled gold button
     * and refusing is faint small print is the specific pattern regulators
     * call out, and here it would also be a lie: refusing costs a reader
     * nothing at all on this site. Both controls carry the same size and
     * weight classes; only the fill differs.
     */
    const buttons = [...banner.matchAll(/className="(row-tap rounded[^"]*)"/g)]
      .map((match) => match[1])
      .filter((value) => value.includes("px-4"));

    expect(buttons.length).toBeGreaterThanOrEqual(2);

    for (const shared of ["text-sm", "font-semibold", "px-4"]) {
      for (const value of buttons) {
        expect(value, `a banner button is missing ${shared}`).toContain(shared);
      }
    }
  });

  it("does not grant advertising consent while there is no advertising", () => {
    // Consent has to be specific to a purpose in play. Banking "ads: true"
    // from a reader shown a notice about visit counting would hand AdSense
    // permission nobody knowingly gave it.
    expect(banner).toContain("ads: allow && ADS_ENABLED");
  });

  it("offers a way back, on a page a reader can actually find", () => {
    expect(banner).toContain("ConsentChoicePanel");
    expect(banner).toContain("clearConsent");

    const cookies = readFileSync(
      join(process.cwd(), "app", "(static)", "cookies", "page.tsx"),
      "utf8",
    );
    expect(cookies).toContain("ConsentChoicePanel");
  });
});
