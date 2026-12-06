import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { LEGAL_PAGES } from "@/lib/legal";
import { awaitingTranslation, PENDING_LEGAL_PATHS } from "@/lib/paths";
import { indexableEntries, sectionById } from "@/lib/sitemap-entries";
import { LEGAL_UPDATED } from "@/lib/site-config";

/**
 * Guards the policy pages.
 *
 * Two different failures are worth catching here, and they pull in opposite
 * directions.
 *
 * The first is omission. Google's AdSense policies require specific
 * disclosures — third-party vendors and cookies, the Ads Settings opt-out, the
 * aboutads.info opt-out, a link to how Google uses site data — and a review
 * that fails on a missing sentence costs days. Those sentences are easy to
 * delete by accident while tidying prose, so each one is pinned.
 *
 * The second is leakage. These pages are the obvious place for a real email
 * address to end up hardcoded, and the owner's personal address is not
 * something a public page should carry unless they decided it should. So the
 * address has to come from the environment, and a literal one in the source
 * fails this file.
 */

const ROOT = join(process.cwd(), "app", "(static)");

function pageSource(path: string): string {
  const file = join(ROOT, path.replace(/^\//, ""), "page.tsx");
  expect(existsSync(file), `${path} has no page at ${file}`).toBe(true);
  return readFileSync(file, "utf8");
}

const sources = new Map(
  LEGAL_PAGES.map((page) => [page.path, pageSource(page.path)] as const),
);

const privacy = sources.get("/privacy") ?? "";
const cookies = sources.get("/cookies") ?? "";

describe("the legal pages", () => {
  it("all exist and are listed in one place", () => {
    expect(LEGAL_PAGES.length).toBe(5);

    const paths = LEGAL_PAGES.map((page) => page.path);
    expect(new Set(paths).size).toBe(paths.length);

    for (const page of LEGAL_PAGES) {
      expect(page.path).toMatch(/^\/[a-z-]+$/);
      expect(page.label.trim()).toBeTruthy();
    }
  });

  /*
   * These pages want to be findable in search — a reader weighing up whether
   * to trust the tracker should be able to reach the privacy policy without
   * knowing the URL, and a reviewer should not have to guess either. They are
   * still written in English, and the site is now Spanish, so for the moment
   * that intent is overruled by `awaitingTranslation()`: a privacy policy a
   * Spanish reader cannot read earns nothing by being indexed.
   *
   * The assertion is the invariant rather than either era's answer, so it
   * holds before and after the pages are translated and needs no edit when
   * they are. What it rules out is the state that would actually be wrong:
   * listed in the sitemap while carrying a noindex tag.
   */
  it("are listed in the sitemap exactly when their copy is ready", () => {
    const listed = indexableEntries(sectionById("legal")).map(
      (entry) => entry.path,
    );

    for (const page of LEGAL_PAGES) {
      expect(sources.get(page.path)).toContain("indexable: true");
      expect(
        listed.includes(page.path),
        `${page.path}: sitemap and robots tag disagree`,
      ).toBe(!awaitingTranslation(page.path));
    }
  });

  it("has no stale or misspelled entry in the pending-translation list", () => {
    // lib/paths.ts repeats these five paths because lib/legal.ts owns their
    // labels and ordering. A typo there would silently stop gating a page, so
    // the duplication is allowed only with this check next to it.
    const real = LEGAL_PAGES.map((page) => page.path);
    for (const path of PENDING_LEGAL_PATHS) {
      expect(real, `${path} is not a legal page`).toContain(path);
    }
  });

  it("are reachable from the footer of every page", () => {
    // The footer is in the root layout, so this is the one link set that
    // appears everywhere — including on a page a reviewer lands on directly.
    const footer = readFileSync(
      join(process.cwd(), "components", "Chrome.tsx"),
      "utf8",
    );

    expect(footer).toContain("LEGAL_PAGES");
    expect(footer).toContain("Legal");
  });

  it("carry the advertising disclosures Google requires", () => {
    const required: Array<[string, string]> = [
      ["third-party vendors", "the vendors-use-cookies sentence"],
      ["Google", "a mention of Google as the ad vendor"],
      ["google.com/settings/ads", "the Google Ads Settings opt-out link"],
      ["aboutads.info", "the aboutads.info opt-out link"],
      [
        "policies.google.com/technologies/partner-sites",
        "the link to how Google uses data from sites using its services",
      ],
      ["policies.google.com/privacy", "a link to Google's privacy policy"],
    ];

    // Case-insensitively: "Third-party vendors" opens a sentence on the page,
    // and a test that fails on a capital letter teaches nothing.
    const haystack = privacy.toLowerCase();
    for (const [needle, what] of required) {
      expect(haystack, `the privacy policy is missing ${what}`).toContain(
        needle.toLowerCase(),
      );
    }

    // The cookie policy repeats the opt-outs, because a reader who arrives
    // there from the footer should not have to hop pages to act on them.
    expect(cookies).toContain("google.com/settings/ads");
    expect(cookies).toContain("aboutads.info");
  });

  it("says the disclosures hold whether or not ads are running yet", () => {
    // The point of ADS_ENABLED: the disclosures are published up front, and
    // only the tense moves. Dropping the flag would leave the page claiming
    // ads run when none has ever loaded, or hiding the disclosures until the
    // day they are needed — and the review happens before that day.
    expect(privacy).toContain("ADS_ENABLED");
    expect(cookies).toContain("ADS_ENABLED");
  });

  it("covers consent, California and children", () => {
    expect(privacy).toContain("consent");
    expect(privacy).toContain("CCPA");
    expect(privacy).toMatch(/under 13/);
    // The game is rated for adults, which is the reason this is not a site
    // directed at children. Stating it is what makes the COPPA claim credible.
    expect(privacy).toMatch(/\bM for Mature\b/);
  });

  it("tells the truth about where progress is stored", () => {
    // The strongest privacy claim this site has is that it holds nothing. It
    // is only worth making while it stays true.
    expect(privacy).toContain("IndexedDB");
    expect(privacy).toMatch(/never sent to us|travels to a server/);
  });

  it("lists the real storage keys, not a category summary", () => {
    // Each of these is written by lib/*.ts. If a key is renamed and this list
    // is not, the cookie policy becomes fiction.
    for (const key of [
      "gta6-progress",
      "gta6-progress-backup",
      "gta6-progress-replaced",
      "gta6-cards",
      "gta6-vehicles",
      "gta6-theme",
      "gta6-backup-reminder",
      "gta6-storage-probe",
    ]) {
      expect(cookies, `the cookie policy does not list ${key}`).toContain(key);
    }
  });

  it("hardcodes no email address anywhere", () => {
    // The contact address comes from NEXT_PUBLIC_CONTACT_EMAIL. Publishing a
    // personal address is the user's decision to make, not a default.
    for (const [path, source] of sources) {
      expect(source, `${path} contains a literal email address`).not.toMatch(
        /[\w.+-]+@[\w-]+\.[\w.]+/,
      );
    }
  });

  it("states one last-updated date, in a form that parses", () => {
    expect(LEGAL_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(LEGAL_UPDATED))).toBe(false);

    // One date for all five pages, from the shared header, so they cannot
    // drift apart and imply one was reviewed more recently than another.
    for (const [path, source] of sources) {
      expect(source, `${path} does not use the shared header`).toContain(
        "LegalHeader",
      );
    }
  });

  it("claims no affiliation with Rockstar", () => {
    for (const path of ["/terms", "/disclaimer"]) {
      expect(sources.get(path)).toContain("siteConfig.disclaimer");
    }
  });
});
