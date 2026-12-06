import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { agreementBlurb, agreementLabel } from "@/lib/agreement";
import { HTML_LANG, LOCALES, OG_LOCALE } from "@/lib/locale";
import { formatDate } from "@/lib/seo";
import type { SourceAgreement } from "@/lib/types";
import { fill, term, termWithGloss, ui, unconfirmedTerms } from "@/lib/ui";

/**
 * The site speaks Spanish, and says only what it can back up in Spanish too.
 *
 * Two different jobs here. One is mechanical: the `lang` attribute, no empty
 * strings, placeholders that actually fill. The other is the editorial rule
 * that survived into a second language and could easily not have.
 */

const ROOT = process.cwd();
const read = (...parts: string[]) =>
  fs.readFileSync(path.join(ROOT, ...parts), "utf8");

const AGREEMENTS: SourceAgreement[] = ["three-plus", "two", "one", "conflict"];

describe("the site language", () => {
  it("is Spanish, with no second locale pretending to exist", () => {
    expect(HTML_LANG).toBe("es");
    expect(LOCALES).toEqual(["es"]);
    // English is a later phase. Claiming a locale we do not serve would put a
    // dead hreflang on 774 pages.
    expect(OG_LOCALE).toBeNull();
  });

  it("is set from lib/locale.ts in the root layout", () => {
    const layout = read("app", "layout.tsx");
    expect(layout).toContain("lang={HTML_LANG}");
    expect(layout).not.toContain('lang="en"');
  });

  it("is set in global-error.tsx too, which cannot import it", () => {
    // That file replaces <html> and is deliberately dependency-free, so it
    // carries a literal. This is what stops the literal drifting.
    const source = read("app", "global-error.tsx");
    const match = source.match(/<html lang="([a-z-]+)">/);
    expect(match?.[1]).toBe(HTML_LANG);
  });
});

describe("the interface copy", () => {
  it("has no empty strings", () => {
    const empties: string[] = [];
    const walk = (node: unknown, trail: string) => {
      if (typeof node === "string") {
        if (node.trim() === "") empties.push(trail);
        return;
      }
      if (node && typeof node === "object") {
        for (const [key, value] of Object.entries(node)) {
          walk(value, trail === "" ? key : `${trail}.${key}`);
        }
      }
    };
    walk(ui, "");
    expect(empties).toEqual([]);
  });

  /*
   * The footer sentence was Spanish and the date inside it was not.
   *
   * formatDate hardcoded "en-GB", so every page — the privacy policy
   * included — read "Fuentes revisadas por última vez el 5 December 2026".
   * DATE_LOCALE existed and nothing used it. A half-translated sentence is
   * worse than an English one: it reads as a bug rather than a language.
   */
  it("formats dates in the site's language", () => {
    expect(formatDate("2026-12-05")).toBe("5 de diciembre de 2026");
    expect(formatDate("2026-12-05")).not.toMatch(/December/);
    // A bad date passes through rather than rendering "Invalid Date".
    expect(formatDate("not-a-date")).toBe("not-a-date");
  });

  it("fills placeholders, and leaves an unknown one visible", () => {
    expect(fill(ui.footer.reviewed, { date: "5 de diciembre de 2026" })).toContain(
      "5 de diciembre de 2026",
    );
    // Visible rather than blank: a missing value should look like a bug, not
    // like a sentence that was always meant to read that way.
    expect(fill("Hola {nombre}", {})).toBe("Hola {nombre}");
  });

  /*
   * The chrome is every page's first impression, so English left in it is
   * worth more than a typo on one page.
   *
   * GlobalSearch.tsx is on this list because it was missed the first time
   * round: the header, footer and bottom bar were translated and the search
   * palette still said "Search", "Close" and "Type at least two characters"
   * on all 774 pages. It was found by reading the built HTML, not by anything
   * failing — which is the gap this test exists to close.
   */
  it("carries no leftover English in the chrome", () => {
    for (const file of [
      "components/Chrome.tsx",
      "components/BottomNav.tsx",
      "components/GlobalHeader.tsx",
      "components/GlobalSearch.tsx",
      // Nothing links here, so reading the site never surfaces it. It is
      // reached by every mistyped and every retired URL.
      "app/not-found.tsx",
    ]) {
      // Comments stripped first. Chrome.tsx explains an old layout bug by
      // quoting the column it happened to — "Explore" — and a check that
      // cannot tell prose from markup would make that comment unwritable.
      const source = read(...file.split("/"))
        .replace(/\/\*[\s\S]*?\*\//g, " ")
        .replace(/^\s*\/\/.*$/gm, " ");

      for (const english of [
        '"Home"',
        '"Search"',
        '"Missions"',
        '"Map"',
        '"Tracker"',
        '"Explore"',
        '"Menu"',
        '"Close"',
        '"Site"',
        '"Sections"',
        '"All sections"',
        '"What has changed"',
        '"Skip to content"',
        '"Search Completion Atlas"',
        '"Search query"',
        "Type at least two characters",
        "Searching…",
        "Nothing matched",
        "Open the search page",
        "Search missions, collectibles, requirements",
        "See all results for",
        "Hidden for spoilers",
        "home`",
        "pages`",
        '"Collectibles"',
        '"Activities"',
        '"Catalogue"',
        '"Trophies"',
        '"100% requirements"',
        '"Overview"',
        "Page not found",
        "may have been renamed",
        "isn&rsquo;t here",
        "Where to go instead",
      ]) {
        expect(source, `${file} still has ${english}`).not.toContain(english);
      }
    }
  });
});

describe("the agreement wording", () => {
  /*
   * The rule the whole site rests on, now in a second language.
   *
   * The obvious Spanish for these badges is the wrong Spanish. "Verificado
   * (3+ fuentes)" and "Confirmado por 2 fuentes" both say somebody checked,
   * and nobody did: several launch-week guides agreeing may be several guides
   * copying one another, which we cannot tell from outside. Translation is
   * exactly where a rule like this gets quietly lost, so it is pinned.
   */
  it("never claims anything is verified or confirmed", () => {
    for (const agreement of AGREEMENTS) {
      for (const text of [agreementLabel(agreement), agreementBlurb(agreement)]) {
        expect(text.toLowerCase(), text).not.toMatch(/verific|confirmad/);
      }
    }
    expect(ui.agreement.notReported.toLowerCase()).not.toMatch(/verific/);
  });

  it("still says how many guides agree", () => {
    expect(agreementLabel("three-plus")).toContain("3+");
    expect(agreementLabel("two")).toContain("2");
    for (const agreement of AGREEMENTS) {
      expect(agreementLabel(agreement).trim()).toBeTruthy();
      expect(agreementBlurb(agreement).trim()).toBeTruthy();
    }
  });

  it("gives every level a distinct label", () => {
    const labels = AGREEMENTS.map(agreementLabel);
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe("the game-menu glossary", () => {
  it("admits that none of it is confirmed", () => {
    // We have not seen GTA 6's Spanish menus. Until somebody screenshots one,
    // every term here is our guess and the site has to say so.
    expect(unconfirmedTerms().length).toBeGreaterThan(0);
  });

  it("glosses an unconfirmed term with the English label", () => {
    expect(termWithGloss("progress")).toBe("Progreso (Progress)");
    expect(term("progress")).toBe("Progreso");
  });

  it("does not gloss a term we deliberately leave in English", () => {
    // "Standout" is the game's own word and we keep it, so bracketing it with
    // itself would read as a mistake.
    expect(termWithGloss("standout")).toBe("Standout");
  });
});
