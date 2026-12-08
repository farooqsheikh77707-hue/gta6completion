import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { LEGAL_PAGES } from "@/lib/legal";
import { awaitingTranslation, PATHS } from "@/lib/paths";
import { indexableEntries, sectionById } from "@/lib/sitemap-entries";
import { LEGAL_UPDATED } from "@/lib/site-config";
import { ui } from "@/lib/ui";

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
 *
 * The pages are in Spanish now, so the pinned sentences are too. Translation
 * is where a required disclosure is most likely to go missing — it is the one
 * edit that touches every sentence at once — which is the whole reason this
 * file checks the disclosures by content rather than trusting that a
 * translated page kept them. The storage keys and the opt-out URLs are
 * deliberately *not* translated: a key is an identifier a reader compares
 * against their own browser, and a URL is a URL.
 */

const ROOT = join(process.cwd(), "app", "(static)");

function pageSource(path: string): string {
  const file = join(ROOT, path.replace(/^\//, ""), "page.tsx");
  expect(existsSync(file), `${path} has no page at ${file}`).toBe(true);
  return readFileSync(file, "utf8");
}

/** Every .ts/.tsx file under a directory, so a scan cannot miss a subfolder. */
function sourceFiles(dir: string): string[] {
  const out: string[] = [];

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);

    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      out.push(...sourceFiles(full));
      continue;
    }

    if (/\.tsx?$/.test(entry.name)) out.push(full);
  }

  return out;
}

const sources = new Map(
  LEGAL_PAGES.map((page) => [page.path, pageSource(page.path)] as const),
);

const privacy = sources.get(PATHS.privacy) ?? "";
const cookies = sources.get(PATHS.cookies) ?? "";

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
   * knowing the URL, and a reviewer should not have to guess either.
   *
   * For one commit they were not, because they were still English on a
   * Spanish site and `awaitingTranslation()` held them back. Now that they are
   * translated they are listed again, with no edit to this assertion: it tests
   * the invariant rather than either era's answer, and what it rules out is
   * the state that would actually be wrong — listed in the sitemap while
   * carrying a noindex tag.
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

  it("are all translated, so all five are published", () => {
    // The pair above is satisfied by both pages being held back and pages
    // being published. This says which of the two we are in, so a regression
    // that quietly re-gated the policies would fail rather than pass.
    const listed = indexableEntries(sectionById("legal")).map(
      (entry) => entry.path,
    );
    expect(listed.sort()).toEqual(LEGAL_PAGES.map((page) => page.path).sort());
  });

  it("uses Spanish URLs, with cookies left alone", () => {
    expect(LEGAL_PAGES.map((page) => page.path)).toEqual([
      "/privacidad",
      // Not "galletas". It is the word Spanish uses, and the searched one.
      "/cookies",
      "/terminos",
      "/aviso-legal",
      "/contacto",
    ]);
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
      ["proveedores externos", "the vendors-use-cookies sentence"],
      ["Google", "a mention of Google as the ad vendor"],
      ["google.com/settings/ads", "the Google Ads Settings opt-out link"],
      ["aboutads.info", "the aboutads.info opt-out link"],
      ["youronlinechoices.eu", "the European opt-out link"],
      [
        "policies.google.com/technologies/partner-sites",
        "the link to how Google uses data from sites using its services",
      ],
      ["policies.google.com/privacy", "a link to Google's privacy policy"],
    ];

    // Case-insensitively: "Proveedores externos" opens a sentence on the page,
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
    expect(privacy).toContain("consentimiento");
    expect(privacy).toContain("CCPA");
    expect(privacy).toContain("CPRA");
    expect(privacy).toMatch(/menor de 13/);
    // The game is rated for adults, which is the reason this is not a site
    // directed at children. Stating it is what makes the COPPA claim credible,
    // and the rating letter has to survive translation — "M (para adultos)".
    expect(privacy).toMatch(/\bESRB\b/);
    expect(privacy).toMatch(/\bPEGI\b/);
    expect(privacy).toMatch(/clasificado M/);
  });

  it("tells the truth about where progress is stored", () => {
    // The strongest privacy claim this site has is that it holds nothing. It
    // is only worth making while it stays true.
    expect(privacy).toContain("IndexedDB");
    expect(privacy).toMatch(/no se nos envía|viaja a un servidor/);
  });

  it("lists the real storage keys, not a category summary", () => {
    /*
     * Derived from the source rather than typed out here, and that change has
     * a history. This used to be a hand-written list of eight keys, which
     * meant a ninth key could be added and the cookie policy would quietly
     * become fiction — the test only ever checked the keys somebody had
     * remembered to add to it, so the one case it needed to catch was the
     * exact case it could not see. `gta6-consent` was the ninth.
     *
     * Now every `gta6-*` literal in the codebase has to be either listed on
     * the cookie page or declared below as not being storage. A new key with
     * no disclosure fails, which is the only arrangement where this test is
     * worth running.
     */
    const NOT_STORAGE = new Set([
      // DOM event names, not keys. Nothing is written to the browser for
      // these, so there is nothing for a cookie policy to disclose. The
      // consent module spells its own events `gta6:…` with a colon, which
      // makes the distinction visible at the call site rather than relying on
      // a list like this one; these two predate that and still use a hyphen.
      "gta6-theme-change",
      "gta6-vehicles-changed",
    ]);

    const found = new Set<string>();
    for (const dir of ["lib", "components", "app", "hooks"]) {
      const base = join(process.cwd(), dir);
      if (!existsSync(base)) continue;

      for (const file of sourceFiles(base)) {
        const text = readFileSync(file, "utf8");
        for (const match of text.matchAll(/["'`](gta6-[a-z0-9-]+)["'`]/g)) {
          found.add(match[1]);
        }
      }
    }

    // If this trips, the scan found nothing and is silently vacuous.
    expect(found.size).toBeGreaterThan(5);

    const undisclosed = [...found]
      .filter((key) => !NOT_STORAGE.has(key))
      .filter((key) => !cookies.includes(key))
      .sort();

    expect(
      undisclosed,
      "storage keys written by the code but absent from the cookie policy",
    ).toEqual([]);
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
    // From the dictionary, not retyped per page. There was an English copy in
    // lib/site-config.ts and a Spanish one here while the pages were being
    // translated; it is one statement in one place again, which is the only
    // arrangement where editing the wording cannot leave half the site saying
    // something different.
    for (const path of [PATHS.terms, PATHS.disclaimer, PATHS.contact]) {
      expect(sources.get(path), path).toContain("ui.footer.disclaimer");
    }
    expect(ui.footer.disclaimer).toMatch(/Rockstar Games/);
    expect(ui.footer.disclaimer).toMatch(/Take-Two/);
  });

  it("reaches the privacy and cookie pages from the others", () => {
    // A reader who lands on the contact page with a data question should not
    // have to go hunting through the footer for the policy that answers it.
    const contact = sources.get(PATHS.contact) ?? "";
    expect(contact).toContain("PATHS.privacy");
    expect(contact).toContain("PATHS.cookies");
    expect(privacy).toContain("PATHS.cookies");
  });
});
