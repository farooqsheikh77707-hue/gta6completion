import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { agreementBlurb, agreementLabel } from "@/lib/agreement";
import { HTML_LANG, LOCALES, OG_LOCALE } from "@/lib/locale";
import { PATHS } from "@/lib/paths";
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
  /*
   * Hoisted out of the loop below so a second test can check the list itself.
   *
   * The list IS the check, which makes a file left off it a file nobody is
   * checking -- and that has now happened three times (CardSetGrid.tsx, whose
   * scanner count was zero because every string was in a template literal;
   * Faq.tsx, whose English heading was a default parameter on 40 pages; and
   * the 277 base-model vehicle pages, English end to end). The companion test
   * closes the loop by deriving what SHOULD be here from the routes.
   */
  const CHECKED_FILES = [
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
      // The trophies page, end to end: the list, the platinum roadmap and
      // the page body. The roadmap and the list print the same four risk
      // prefixes, which is why they share the strings rather than each
      // holding a copy.
      "components/Trophies.tsx",
      "components/PlatinumRoadmap.tsx",
      "app/(tracker)/trofeos/page.tsx",
      // The 100% page: the site's flagship, plus the planning panel above
      // its checklist. Faq.tsx is here for its default heading, which was an
      // English <h2> on every page that omits the prop.
      "components/CompletionStrategy.tsx",
      "components/Faq.tsx",
      "app/(tracker)/gta-6-100-por-ciento/page.tsx",
      // The cards hub. CardSetGrid was not on this list and the string
      // inventory reported zero for it, because every one of its fourteen
      // strings sits inside a template literal.
      "components/CardSetGrid.tsx",
      "app/(tracker)/cartas/page.tsx",
      // The four card sub-pages, which is /cartas plus 18 set pages.
      "app/(tracker)/cartas/[set]/page.tsx",
      "app/(tracker)/cartas/que-se-pueden-perder/page.tsx",
      "app/(tracker)/cartas/mas-valiosas/page.tsx",
      "app/(tracker)/cartas/codigos-de-cajas-fuertes/page.tsx",
      // The vehicles cluster: the last of the in-scope Spanish routes, and
      // 344 pages between the two dynamic ones.
      "app/(tracker)/vehiculos/page.tsx",
      "app/(tracker)/vehiculos/[class]/page.tsx",
      "app/(tracker)/coches-raros/page.tsx",
      "app/(tracker)/coches-raros/[vehicle]/page.tsx",
      /*
       * The 277 base-model detail pages. This file was missing from the list
       * above when the vehicles phase was called done, and it was English end
       * to end -- title, description, every heading and all three FAQ
       * entries. Nothing caught it because the list IS the check, so a file
       * left off it is a file nobody is checking.
       */
      "app/(tracker)/vehiculos/[class]/[vehicle]/page.tsx",
      /*
       * The five policy pages. Translated in an earlier phase but never added
       * here, which the derived test below flagged on its first run — so its
       * first act was to find five files it was meant to find.
       */
      "app/(static)/privacidad/page.tsx",
      "app/(static)/cookies/page.tsx",
      "app/(static)/terminos/page.tsx",
      "app/(static)/aviso-legal/page.tsx",
      "app/(static)/contacto/page.tsx",
      /*
       * The homepage, which is the one route the derived check below cannot
       * find by its segment: PATHS.home is "/", so there is no segment to
       * match on. It was also the worst place for English to sit -- the page
       * hardcodes `indexable: true` with the comment "always eligible", so
       * flipping SITE_INDEXING on would have handed Google an English title,
       * description and body at the site root, under <html lang="es">.
       */
      "app/(tracker)/page.tsx",
      "components/Home.tsx",
      /*
       * The two client components that render on the homepage above the fold.
       * Neither was on this list when the homepage was called done, and both
       * were English end to end -- JourneyPanel is the first thing under the
       * hero, and Overview is the percentage meter. Found by scanning the
       * prerendered HTML, which is now the fifth time the rendered page knew
       * something the source scanner did not.
       */
      "components/JourneyPanel.tsx",
      "components/Overview.tsx",
      /*
       * The map, which is now a Spanish route and so is swept by the derived
       * check below -- it flagged this file before the list did, which is
       * what deriving it from PATHS is for.
       */
      "app/(tracker)/mapa/page.tsx",
      "components/LeonidaMap.tsx",
      /*
       * The export/import/share panel, which renders on the homepage. Its
       * five plural forms were built as `item${n === 1 ? "" : "s"}` -- a
       * shape that works in English and in almost no other language, so the
       * strings had to be split rather than translated in place.
       */
      "components/DataPanel.tsx",
      /*
       * The mission list and the 101 walkthrough pages, moved from /missions
       * to /misiones once their copy was translated. The prose itself comes
       * from content/es/missions.json through lib/mission-copy.ts, and
       * tests/mission-copy.test.ts checks every step has a Spanish version;
       * these are the page templates and panels around it.
       */
      "app/(tracker)/misiones/page.tsx",
      "app/(tracker)/misiones/[slug]/page.tsx",
      "components/MissionWalkthrough.tsx",
      "components/Walkthrough.tsx",
      "components/WalkthroughIndex.tsx",
      "components/MissionLocator.tsx",
      "components/MissionImages.tsx",
      "components/MissionShape.tsx",
      "components/HeistChainDiagram.tsx",
      "components/VideoEmbed.tsx",
      /*
       * The last thirteen routes, translated and moved to Spanish addresses
       * in December 2026. Their prose comes from content/es/prose.json and
       * content/es/names.json (checked in tests/prose-copy.test.ts); these
       * are the page templates.
       */
      "app/(tracker)/actividades/page.tsx",
      "app/(tracker)/atascado-en-el-99/page.tsx",
      "app/(tracker)/buscar/page.tsx",
      "app/(tracker)/cambios/page.tsx",
      "app/(tracker)/catalogo/page.tsx",
      "app/(tracker)/catalogo/[category]/page.tsx",
      "app/(tracker)/coleccionables/page.tsx",
      "app/(tracker)/coleccionables/[category]/page.tsx",
      "app/(tracker)/overlay-streaming/page.tsx",
      "app/(tracker)/que-hacer-ahora/page.tsx",
      "app/(tracker)/que-se-puede-perder/page.tsx",
      "app/(tracker)/regiones/page.tsx",
      "app/(tracker)/regiones/[slug]/page.tsx",
      "app/(static)/como-funciona/page.tsx",
      "app/(static)/completado-real/page.tsx",
  ];

  /**
   * Every page under a Spanish route has to be on the list above.
   *
   * Derived from `PATHS` rather than written out, so adding a Spanish route
   * and forgetting to check its pages fails here instead of shipping English
   * at a Spanish URL. Legal pages live under (static) and the rest under
   * (tracker), so both groups are swept.
   */
  it("checks every page that sits on a Spanish route", () => {
    const spanishSegments = Object.values(PATHS)
      .filter((path) => path !== PATHS.home)
      .map((path) => path.split("/")[1]);

    const missing: string[] = [];
    for (const group of ["app/(tracker)", "app/(static)"]) {
      for (const file of tsxFiles(group)) {
        if (!file.endsWith("/page.tsx")) continue;
        const rest = file.slice(group.length + 1);
        /*
         * A group's own page.tsx IS PATHS.home, which has no segment to match
         * on -- so the first version of this test swept every Spanish route
         * except the root one. The homepage is the single page the most
         * visitors see.
         */
        const segment = rest === "page.tsx" ? PATHS.home : rest.split("/")[0];
        if (segment !== PATHS.home && !spanishSegments.includes(segment)) {
          continue;
        }
        if (!CHECKED_FILES.includes(file)) missing.push(file);
      }
    }

    expect(missing).toEqual([]);
  });

  it("carries no leftover English in the controls", () => {
    for (const file of CHECKED_FILES) {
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
        /*
         * These four were found in the rendered HTML, not the source, and
         * every one of them sat in a file already marked translated. All
         * four were written as a template literal or a JSX expression
         * (`Tick all ${n}`, `Showing {a} of {b}`), which is the one shape
         * the source scanner cannot see. That is now four separate
         * occasions; the scanner's count is a floor, never a total.
         */
        "Tick all ",
        "Tick these ",
        "Showing {",
        "Open the map on ",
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
        // The trophies slice. The first four are the ones that matter: the
        // missable/warned distinction is the site's most load-bearing
        // wording, and both the list and the roadmap print it.
        "Can be missed:",
        "Warned about, but not missable",
        "Sources disagree:",
        "Careful:",
        "Hidden trophy",
        "Counted through",
        "trophy asks",
        "100% asks",
        "The platinum follows",
        "What you need for the platinum",
        "Already under way",
        "Not started",
        "Nothing to count",
        "already earned",
        "arrive on the way to 100%",
        "ask for more than 100% does",
        "nothing here can follow",
        "How we decide what to publish",
        "No difficulty ratings and no time estimates",
        "trophies &amp; achievements",
        "and how to unlock them",
        "Hidden in game",
        "Online or DLC trophies",
        "Genuinely missable",
        "Difficulty rating",
        "Time to platinum",
        "What this page tracks for you",
        "Not yet sourced",
        "How long does the GTA 6 platinum take?",
        "Which GTA 6 trophies can be missed?",
        "Why some trophies say nothing",
        "GTA 6 trophy questions",
        "Track the 35 official 100% requirements",
        "The full missables list",
        "All missions, chapter by chapter",
        "Why we hesitate",
        "the trophy list",
        // The 100% page and its planning panel.
        'heading = "Questions"',
        "Plan which to do first",
        "The story is the part with a deadline",
        "No room for error",
        "Where the slack is",
        "Fewest to do",
        "Margin unknown",
        "What to do next",
        "do these together",
        "Work out what to do next",
        "Stuck at 99%?",
        "See which missions, and when each one closes",
        "Where to find",
        "more in the checklist below",
        "needed, total unknown",
        // Not a bare "spare": VehicleProgressPanel has a `spare` count of its
        // own, and a needle that matches an identifier tests nothing.
        "} spare`",
        "The full checklist",
        "Why there is no single percentage here",
        "you are at",
        "Already near the end?",
        "Track individual story missions",
        "the 100% requirements",
        "Requirements here are cross-checked",
        "How many requirements are there for 100%",
        "Do I have to do everything in the game?",
        "Do I need an account",
        // The cards hub and its set grid.
        "sets finished",
        "cards\n                ticked",
        "need climbing",
        "need a boat",
        "in safes",
        "can be missed",
        "backed by two or more guides",
        "areas ·",
        "the card-sets requirement is met",
        "earns Don't Touch My Deck",
        "How solid is this?",
        "The quickest trophy",
        "Shortcuts worth having",
        "Where these locations come from",
        "Cards located",
        "Sets needed for 100%",
        "Cards on the short route",
        "Cards in safes",
        "Cards you can miss",
        "Dearest duplicates",
        "see the set-by-set breakdown",
        "publications credited across these pages",
        "How many collectible cards",
        "Which card sets can I skip?",
        "Can I sell a card without losing progress?",
        // The four card sub-pages.
        "Card Locations",
        "cards in the set, across",
        "3+ guides agree",
        "With a price",
        "reported in total",
        "no guide has published one",
        "What this set asks of you",
        "Spread across",
        "Collect this one when you pass it",
        "Guides disagree about these",
        "Both reported spots are listed",
        "of these are in safes",
        "code not published",
        "Each card above credits",
        "Card set not found",
        "Published codes",
        "In a safe, no published code",
        "card safe codes",
        "most valuable collectible cards",
        "Read these prices carefully",
        "Dearest first",
        "cards with no price",
        "no price reported",
        "missable collectible cards",
        "Even losing one does not cost you",
        "Can be lost for the playthrough",
        "Looks missable, is not",
        "How we decided which is which",
        "reported but unconfirmed",
        "everything in GTA 6 that can be permanently lost",
        // Both spellings of the alternate-spot label, which had drifted into
        // "Also:" in one file and "Backup:" in the other.
        '"Main: "',
        '"Backup: "',
        '"Also: "',
        "Collectible cards\n        </Link>",
        // The vehicles cluster.
        "Full List & Spawns",
        "Spawn Locations",
        "Every GTA 6 vehicle",
        "Base models",
        "Standout one-offs",
        "With a spawn",
        "Guides credited",
        "What this list does not have",
        "Browse by Progress tab",
        "with a reported spawn",
        "All have a location",
        "Cars somebody asks you for",
        "named by a single guide",
        "Not in the standard game",
        "What we are least sure about",
        "Where these come from",
        "Last rebuilt",
        "see the counts page",
        "How the {entry.total} break down",
        "Adds up to",
        "Other tabs",
        "rest on one guide",
        "3+ guides name it",
        "Spawn published",
        "standout vehicles",
        "How solid these locations are",
        "Where to find it",
        "You will need:",
        "Location not reported",
        "Exact spot not reported",
        "What it is built on",
        "A one-off version of the",
        "The guides do not say which year variant",
        "More standout one-offs",
        "Spot not reported",
        "places marked",
        "Not stated",
        "Unbranded",
        "How you get it",
        '"Note: "',
        "Where is the ${entry.name}",
        "Do standout vehicles count",
        // The homepage. Its three-systems row, database grid, card feature,
        // dataset table and map preview were all English, and the eight
        // `href` values beside them were route literals.
        "complete GTA",
        "Explore Leonida. Discover",
        "Explore the map",
        "Start the 100% tracker",
        "Browse the database",
        "to search everything",
        "Three different totals",
        "Official in-game 100%",
        "Atlas catalogue",
        "What three guides agree",
        "tracked items",
        "scored separately again",
        "New in the database",
        "collectible cards, with directions",
        "backed by 3+ guides",
        "a single guide, and labelled so",
        "Browse all ",
        "What you can miss",
        "story missions by chapter",
        "Every discovery category",
        "which sets you can skip",
        "the rest of the side content",
        "with the totals that are agreed",
        "hidden ones kept hidden",
        "lock yourself out of",
        "no verified\n        per-item lists",
        "how fresh",
        "Last rebuilt {",
        "full history of changes",
        "places you can find on the map",
        "collectible pickups pinned",
        "Open the map →",
        "Open the map on one kind",
        "Story missions",
        "Side activities",
        "Collectible card locations",
        "Map of Leonida",
        "Tracked items and requirements",
        "sources cited across them",
        "carry a recorded doubt",
        "Free GTA 6 completion tracker",
        // The journey panel and the percentage meter.
        "completion journey",
        "Pick up where you left off",
        "You were last working through",
        "Nothing to sign up for",
        "See what 100% needs",
        "Find it in the world",
        "Tick it off",
        "Open the tracker",
        "Explore the map",
        "What should I do next",
        "items that count toward",
        "Atlas catalogue holds",
        "we cannot confirm count",
        "35-requirement checklist",
        "Why there are two numbers",
        "Why this number is provisional",
        "never added to the main percentage",
        "Nothing confirmed yet",
        " left of ",
        /*
         * The typed-in landmark count, which was both a drift risk and the
         * wrong convention: "4,102" is English grouping, and Spanish writes
         * 4.102. It is now derived and passed through formatCount.
         */
        "4,102",
        // The map page and its workspace.
        "interactive map",
        "locations across Leonida",
        "How to use the map",
        "Drag to move",
        "Tick a box",
        "Zoomed out",
        "Hollow markers",
        "Why some markers are hollow",
        "Collectibles are not on the map",
        "Browse collectibles",
        "Where this map comes from",
        "real-world address",
        "Loading the map",
        "Loading landmarks",
        "Search by name, district or region",
        '"Regions"',
        '"Hide all"',
        '"Filters"',
        '"Done"',
        "Framed on",
        "Show all of Leonida",
        "Filters and search",
        "Close filters",
        "Map of Leonida",
        /*
         * Anchored to the JSX shape it came from — `{…} landmarks` — and not
         * to the bare word, which is also a property name on the region
         * boxes and on `mapArea`, in four translated files. A needle that
         * matches an identifier tests nothing and blocks the fix.
         */
        "} landmarks",
        // The progress panel.
        "Your progress",
        "no account, no sign-in",
        "items checked",
        "Export a backup",
        "Import a backup",
        "Reset progress",
        "could not be read",
        "Replace your progress?",
        "Clear all your progress?",
        "cannot be undone",
        "Merge (recommended)",
        "Building a link",
        "Share my progress",
        "progress worth",
        "fits in a link",
        "Your share link",
        "read-only copy",
        "Their own",
        /*
         * The English plural idiom itself. Five call sites built their
         * plurals this way, and a revert of any one of them puts an English
         * "s" back on a Spanish noun.
         */
        `=== 1 ? "" : "s"`,
        "Unnamed landmark",
        "Recorded as",
        "treat it as unconfirmed",
        "zoom in to separate them",
        "What the building is",
        "Show only ",
        "Places (",
        /*
         * The legend used to title-case the dataset's own keys, so all 74
         * entries were English without the word ever appearing in our
         * source. If this helper comes back, so does the English legend.
         */
        "words.charAt(0).toUpperCase()",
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
    /*
     * The Consent Mode state, discussed as a concept on /privacidad and
     * /cookies. Not a control: there is no button reading "denegado" and
     * nothing for a reader to go and find, which is the test this list
     * applies. It is quoted because the policy pages are explaining what the
     * site tells Google, and the word is the instruction itself.
     *
     * The accept button in those same paragraphs is NOT here — it is
     * interpolated from ui.consent.accept, because that one really is a
     * control, and prose telling somebody to press a button that has since
     * been renamed is exactly the failure this file was written for.
     */
    "denegado",
    // The badge reads "Provisional" in both languages, so this one is
    // accidentally right; it is interpolated when how-it-works is done.
    "provisional",
    // Illustrations of what a number looks like, not labels.
    "20 de 35 cumplidos",
    "57% completado",
    "tres grupos ponderados",
    /*
     * Concepts, discussed in prose. "no price reported" and "reported but
     * unconfirmed" came off this list with the card pages -- the first was
     * worse than untranslated: it quoted text that appears nowhere in the
     * UI, so it sent readers looking for a label that does not exist.
     */
    "confirmed",
    // A map category value from the content files, not a control.
    "residential",
    /*
     * Spanish quotes on the translated policy pages, found the moment this
     * tripwire learned to see «guillemets». One of the six it caught WAS a
     * control -- the disclaimer quoted the agreement badge's label as a
     * literal -- and now interpolates. These five are not controls:
     */
    // The word the site refuses to use for agreement between guides. There
    // is no dictionary entry to interpolate, which is the whole point.
    "verificado",
    // An example of a reader's own message, on the contact page.
    "el número de saltos acrobáticos está\n          mal",
    // Terms of art, quoted as vocabulary: "personalised" advertising, and
    // "sharing" as the CCPA defines it.
    "personalizado",
    "compartir",
    // Analytics events, described rather than displayed anywhere.
    "se ha marcado un\n              elemento",
    "se ha creado un enlace para\n              compartir",
  ];

  function quotedLiterals(file: string): string[] {
    const source = read(...file.split("/"))
      .replace(/\/\*[\s\S]*?\*\//g, " ")
      .replace(/^\s*\/\/.*$/gm, " ");

    const found: string[] = [];
    /*
     * Spanish quotation marks count too. The first version of this looked for
     * &ldquo; and &quot; only, which is every quote an English page uses --
     * so a translated page written with «guillemets», as ui.json already
     * uses, would have walked straight past the tripwire. The whole point is
     * to catch quotes on pages being translated, which are exactly the pages
     * that stop using the English marks.
     */
    for (const match of source.matchAll(
      /&ldquo;([^&]*)&rdquo;|&quot;([^&]*)&quot;|&laquo;([^&]*)&raquo;|«([^»]*)»|“([^”]*)”/g,
    )) {
      const inner = (
        match[1] ??
        match[2] ??
        match[3] ??
        match[4] ??
        match[5] ??
        ""
      ).trim();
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

  /*
   * Every FAQ heading, in one assertion.
   *
   * This was the largest single piece of English left on the site and the
   * quote tripwire could not see it, because a heading is a prop value and
   * not a quoted phrase inside prose. Fourteen call sites, of which six
   * built the heading as `${name} questions` -- so one untranslated pattern
   * put an English <h2> on 705 of 774 pages, including every card set,
   * vehicle, mission and region page.
   *
   * The check is deliberately narrow: no `heading=` on a <Faq> may contain
   * the English word. That catches both a new literal and a revert of one of
   * the six templates, without needing to judge whether a string is Spanish.
   */
  it("gives every FAQ a Spanish heading", () => {
    const offenders: string[] = [];
    for (const dir of ["app", "components"]) {
      for (const file of tsxFiles(dir)) {
        const source = read(...file.split("/"));
        for (const call of source.matchAll(/<Faq\b([\s\S]*?)\/>/g)) {
          const heading = /heading=(\{[^}]*\}|"[^"]*")/.exec(call[1])?.[1];
          if (heading === undefined) continue;
          /*
           * Identifiers do not count, only the text a reader sees. The
           * dictionary key IS `questionsAbout`, so testing the raw prop
           * flagged the very call sites that had just been fixed -- the
           * first version of this test failed on its own fix.
           */
          const literal = heading.replace(/\bui(\.\w+)+/g, " ");
          if (/question/i.test(literal)) {
            offenders.push(`${file}: ${heading}`);
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("has a Spanish default for the FAQ heading", () => {
    // Three call sites omit the prop, which is 40 pages. A default value is
    // invisible to a scanner that reads JSX text, which is how the English
    // one survived the chrome pass.
    expect(ui.common.questions).toBe("Preguntas");
    expect(fill(ui.common.questionsAbout, { name: "X" })).toBe(
      "Preguntas sobre X",
    );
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

  /*
   * The three trophy risk prefixes, pinned here rather than in a page test.
   *
   * They cannot be checked against rendered HTML: of the 55 trophies in the
   * content today, 54 carry no missable claim and one is disputed, so the
   * "permanent" and "warned" branches never render. The wording is the most
   * load-bearing on the site -- a warning attached to a trophy is NOT the
   * trophy being missable -- so it is held by an assertion instead of by
   * data that happens to exercise it.
   */
  it("keeps 'can be missed' apart from 'warned about'", () => {
    const missable = ui.trophies.canBeMissed;
    const warned = ui.trophies.warnedNotMissable;

    expect(missable).not.toBe(warned);
    // The warned case has to deny missability out loud, in words. If it ever
    // reads as a plain warning, the distinction is gone.
    expect(warned.toLowerCase()).toMatch(/\bno se puede perder\b/);
    expect(missable.toLowerCase()).toMatch(/\bse puede perder\b/);

    // And neither may collapse into the third branch, which is about
    // sources contradicting each other and not about risk at all.
    for (const text of [missable, warned]) {
      expect(text).not.toBe(ui.badge.conflict);
    }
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
