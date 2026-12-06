import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { agreementBlurb, agreementLabel } from "@/lib/agreement";
import { HTML_LANG, LOCALES, OG_LOCALE } from "@/lib/locale";
import { formatDate } from "@/lib/seo";
import { submissionBody, submissionTitle } from "@/lib/submission";
import type { Submission } from "@/lib/submission";
import type { SourceAgreement, VerificationStatus } from "@/lib/types";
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

/** Every .tsx under a directory, as repo-relative forward-slash paths. */
function tsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(path.join(ROOT, dir))) {
    const rel = `${dir}/${entry}`;
    if (fs.statSync(path.join(ROOT, rel)).isDirectory()) {
      out.push(...tsxFiles(rel));
    } else if (entry.endsWith(".tsx")) {
      out.push(rel);
    }
  }
  return out;
}

const AGREEMENTS: SourceAgreement[] = ["three-plus", "two", "one", "conflict"];

const SAMPLE: Submission = {
  entityId: "flamencos",
  entityName: "Flamencos",
  path: "/cartas",
  kind: "correction",
  platform: "ps5",
  note: "Está detrás del puerto, no delante.",
  contentVersion: 53,
};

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

describe("the tracker machinery", () => {
  /*
   * The controls a visitor actually touches, on every high-intent page.
   *
   * These were found with a scanner over components/, not by reading: the
   * filter dropdowns, the quantity stepper's aria-labels, the playthrough
   * manager and the correction form were all still English after the chrome
   * was done, and nothing failed. The needles below are the strings that
   * were there, so a revert is caught rather than re-discovered.
   */
  it("carries no leftover English in the controls", () => {
    for (const file of [
      "components/Tracker.tsx",
      "components/Requirements.tsx",
      "components/ItemRow.tsx",
      "components/PlaythroughSwitcher.tsx",
      "components/SubmitEvidence.tsx",
      "components/Notices.tsx",
      "components/BackupReminder.tsx",
      // On 767 of 773 pages, and it links to /how-it-works from every one of
      // them -- so leaving it English sent Spanish readers into English.
      "components/InfoSections.tsx",
      // The high-intent pages: cards, vehicles, rare cars.
      "components/CardChecklist.tsx",
      "components/CardSetTable.tsx",
      "components/CardPlanner.tsx",
      "components/VehicleTable.tsx",
      "components/VehicleProgressPanel.tsx",
      "components/StandoutChecklist.tsx",
      "components/VehicleScanButton.tsx",
    ]) {
      const source = read(...file.split("/"))
        .replace(/\/\*[\s\S]*?\*\//g, " ")
        .replace(/^\s*\/\/.*$/gm, " ");

      for (const english of [
        '"Show all"',
        '"Remaining only"',
        '"Completed only"',
        '"Sources disagree"',
        '"Any character"',
        '"Not recorded"',
        '"Not met yet"',
        '"Set by hand"',
        '"From your missions"',
        '"Search by name"',
        '"Filter items"',
        '"Filter requirements"',
        '"Filter by character"',
        '"Spoiler-free mode"',
        '"Do this first"',
        '"Locks after"',
        '"Permanent"',
        '"Alternative"',
        '"Removed"',
        '"Switch to this"',
        '"Rename"',
        '"Archive"',
        '"Unarchive"',
        '"Copy the report"',
        '"What you found"',
        "One fewer for",
        "One more for",
        "Progress for",
        "Reveal the name of",
        "Nothing here matches your search",
        "Everything here is checked off",
        "Worth knowing",
        "Removed since you checked",
        "Overall completion of known items",
        "Start another playthrough",
        "You cannot archive your only playthrough",
        "Something wrong, or confirmed it yourself",
        "No account needed and nothing is stored",
        "Progress can&rsquo;t be saved in this browser",
        "Export a backup",
        "Not now",
        "Sources last reviewed",
        "Compiled from published guides",
        "spoilers and verification work",
        "Recently updated",
        "Related categories",
        "content version",
        "What counts toward 100%",
        "How spoilers work",
        "Where your progress lives",
        "Unclear if it counts",
        '"Hide found"',
        '"Group by area"',
        '"Dearest first"',
        '"Clear this set"',
        '"Clear all"',
        '"Clear these"',
        '"Clear this tab"',
        '"Not scanned"',
        '"Spawn reported"',
        '"Named by 1 guide"',
        '"On a request list"',
        '"Guides disagree"',
        '"Skippable"',
        '"Unavoidable"',
        '"Needed for 100%"',
        '"Safe codes →"',
        "Can be missed",
        "Details and sources",
        "Hide details",
        "Reported spots",
        "Checked against",
        "will not let the page save anything",
        "Ticks are kept in this browser only",
        "Kept in this browser only",
        "Have you scanned it",
        "Mark as scanned",
        "Looking for a single card",
        "Safe to skip entirely",
        "Every card, set by set",
        "Area known, exact spot not reported",
        "Base model not settled",
        "Nobody has published one",
        "No spawn published",
        "Not branded in the Progress menu",
        "Nothing matches that",
      ]) {
        expect(source, `${file} still has ${english}`).not.toContain(english);
      }
    }
  });

  it("keeps the report's machine-readable handle in English", () => {
    // The visitor reads the body, so it is Spanish. The title's `kind` is a
    // slug we triage by, and translating it would break that silently.
    expect(submissionTitle(SAMPLE)).toBe("[correction] Flamencos");
  });

  it("writes the report the visitor sends in Spanish", () => {
    const body = submissionBody(SAMPLE);
    expect(body).toContain(ui.submit.report.entity);
    expect(body).toContain(ui.submit.report.page);
    expect(body).not.toMatch(/\bEntity:|\bPage:|\bContent version:/);
  });
});

describe("prose that names a control", () => {
  /*
   * Translating a button can silently falsify a sentence.
   *
   * /cartas/<set> told the reader to tap "Details and sources" and to use
   * "Group by area". Both were hardcoded English while the controls they
   * name had become "Detalles y fuentes" and "Agrupar por zona" -- so on 18
   * pages the instructions pointed at things that were not on the screen.
   * Nothing failed: the prose was valid English and the buttons were valid
   * Spanish.
   *
   * So a quoted control label has to be interpolated from the dictionary.
   * This is a tripwire rather than a needle list: a NEW hardcoded quote
   * fails here and has to be justified in ALLOWED, instead of waiting to be
   * noticed in a rendered page.
   */
  /*
   * A quoted literal belongs here only when it is NOT a control the reader
   * has to find on screen. These all sit inside English paragraphs that the
   * page-body phase still has to translate, and each quotes a concept or
   * illustrates what a figure looks like rather than naming a button or a
   * tag -- so none of them can send anybody hunting for a control that is
   * not there. They come out of this list as their pages are translated.
   */
  const ALLOWED: string[] = [
    // The badge reads "Provisional" in both languages, so this one is
    // accidentally right; it is interpolated when how-it-works is done.
    "provisional",
    // Illustrations of what a number looks like, not labels.
    "20 of\n          35 met",
    "57% complete",
    "three weighted\n            groups",
    "you are at\n          X%",
    // Concepts, discussed in prose.
    "no price reported",
    "confirmed",
    "reported but unconfirmed",
    "the last one",
    "do these together",
    // A map category value from the content files, not a control.
    "residential",
  ];

  function quotedLiterals(file: string): string[] {
    const source = read(...file.split("/"))
      .replace(/\/\*[\s\S]*?\*\//g, " ")
      .replace(/^\s*\/\/.*$/gm, " ");

    const found: string[] = [];
    for (const match of source.matchAll(
      /&ldquo;([^&]*)&rdquo;|&quot;([^&]*)&quot;/g,
    )) {
      const inner = (match[1] ?? match[2] ?? "").trim();
      // Interpolated, so it tracks the dictionary. That is the fix.
      if (inner.includes("{")) continue;
      if (inner === "" || ALLOWED.includes(inner)) continue;
      found.push(inner);
    }
    return found;
  }

  it("quotes control labels from the dictionary, not as English literals", () => {
    const offenders: string[] = [];
    for (const dir of ["app", "components"]) {
      for (const file of tsxFiles(dir)) {
        for (const quote of quotedLiterals(file)) {
          offenders.push(`${file}: “${quote}”`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("the badge vocabulary", () => {
  /*
   * Two vocabularies that must not merge.
   *
   * lib/agreement.ts counts how many guides say the same thing. Badge.tsx
   * says who checked. In English the words keep them apart by accident
   * ("cross-checked" vs "confirmed in game"); in Spanish "verificado" and
   * "confirmado" are everyday synonyms, so the distinction only survives if
   * something holds it.
   */
  const STATUSES: VerificationStatus[] = [
    "confirmed-in-game",
    "officially-confirmed",
    "gameplay-verified",
    "community-reported",
    "unverified",
    "disputed",
  ];

  it("labels and explains every status", () => {
    // Keys, not just presence: a status added to the type with no label
    // renders `undefined` in a badge, which looks like a styling bug.
    expect(Object.keys(ui.badge.verification.label).sort()).toEqual(
      [...STATUSES].sort(),
    );
    expect(Object.keys(ui.badge.verification.help).sort()).toEqual(
      [...STATUSES].sort(),
    );
    const labels = STATUSES.map((s) => ui.badge.verification.label[s]);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("says confirmed only where somebody actually confirmed it", () => {
    for (const status of ["confirmed-in-game", "officially-confirmed"] as const) {
      expect(ui.badge.verification.label[status].toLowerCase()).toMatch(
        /confirmad/,
      );
    }
    // Read off someone else's footage. Not our save, so not "confirmado",
    // and not the bare "verificado" that would read as the same claim.
    const footage = ui.badge.verification.label["gameplay-verified"];
    expect(footage.toLowerCase()).not.toMatch(/confirmad|verificad/);
    expect(footage.toLowerCase()).toMatch(/v[ií]deo/);
  });

  it("never lets agreement masquerade as verification", () => {
    // The badge that only counts sources.
    expect(ui.badge.crossChecked.label.toLowerCase()).not.toMatch(
      /verificad|confirmad/,
    );
    expect(ui.badge.conflict.toLowerCase()).not.toMatch(/verificad|confirmad/);

    // Its help may use the word, but only to deny it.
    for (const help of [
      ui.badge.crossChecked.helpOne,
      ui.badge.crossChecked.helpMany,
    ]) {
      expect(help.toLowerCase()).toMatch(/\bni\b|\bno\b/);
      expect(help.toLowerCase()).toMatch(/confirmad/);
    }
  });

  it("counts sources without claiming they are independent", () => {
    expect(fill(ui.badge.crossChecked.label, { count: "3" })).toContain("3");
    // The overclaim the product audit called out: three publications
    // agreeing is not three independent investigations.
    expect(ui.badge.crossChecked.helpMany.toLowerCase()).toMatch(
      /independiente/,
    );
    expect(ui.badge.crossChecked.helpOne.toLowerCase()).toMatch(
      /independiente/,
    );
  });

  it("keeps the badge labels short enough not to wrap", () => {
    // Badges are `whitespace-nowrap`, and Spanish runs longer than English.
    // A label past ~26 characters pushes a row's layout around on a phone.
    for (const status of STATUSES) {
      const label = ui.badge.verification.label[status];
      expect(label.length, `${status}: "${label}"`).toBeLessThanOrEqual(26);
    }
    expect(ui.badge.requirement.unclear.length).toBeLessThanOrEqual(26);
    expect(ui.badge.conflict.length).toBeLessThanOrEqual(26);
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
