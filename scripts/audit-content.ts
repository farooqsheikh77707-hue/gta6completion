/**
 * Readability, depth and originality audit of the published Spanish copy.
 *
 *   npm run build && npm run audit:content
 *
 * Like `audit:html`, this reads the prerendered pages in `.next/server/app`,
 * so it measures what a reader is actually served rather than what the source
 * looks like. Chrome that repeats on all 774 pages — header, nav, footer — is
 * stripped first, because otherwise it dominates every page's score and the
 * numbers stop meaning anything per page.
 *
 * It answers three questions the content guidelines set targets for:
 *
 *  1. **Can an eighth-grader read it?** Fernández Huerta, the standard Spanish
 *     adaptation of Flesch. English Flesch-Kincaid is wrong for Spanish:
 *     Spanish words carry more syllables, so an English formula marks ordinary
 *     Spanish prose as difficult.
 *  2. **Is there enough of it?** Words of real prose per page.
 *  3. **Is it about this page?** The share of sentences that are not repeated
 *     across the page's siblings. A page family where the median page has two
 *     unique sentences is a template with a name slotted in, whatever its word
 *     count says — and that is what Google's spam policy on scaled content
 *     describes.
 *
 * Limits, stated because a number with an unstated limit gets trusted too far:
 * syllables are counted as vowel groups, which undercounts hiatus (`rí-o` is
 * two syllables, counted as one), so scores run slightly optimistic. Block
 * ends are treated as sentence ends, so a page built of table cells and list
 * items reports a very short average sentence and a very high score. That is
 * why the thresholds below flag only the hard floor, and why a score above 100
 * should be read as "this page is a list" and not as "this prose is perfect".
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const APP_DIR = path.join(ROOT, ".next", "server", "app");

/**
 * The floor, not the goal.
 *
 * On the Fernández Huerta scale 60–70 is "normal" and 70–80 "fairly easy";
 * Spanish readability work generally puts the end of compulsory schooling at
 * about 60. Below that a page needs shorter sentences or plainer words before
 * it ships.
 */
const FH_FLOOR = 60;

/** Below this a page is a stub, whatever else is true about it. */
const MIN_WORDS = 180;

/**
 * Two thresholds, because thin content comes in two kinds and only one of
 * them is a defect.
 *
 * A page with almost nothing of its own is a defect: it should not have been
 * generated, and `MIN_UNIQUE_SENTENCES` fails the audit on it.
 *
 * A page that is a short, honest database record is a judgement call, not a
 * bug. The rare-car pages are the live example. The thinnest of them say the
 * vehicle's name, the base model it is built on, its area, its class, which
 * single guide reported it, and that its location is a hangar — because a
 * hangar is all anybody published. Fifty-three of the 281 share a location
 * string with four or more siblings ("Shipping container" on 12, "Garage" on
 * 11), so their location sentence reads as template however true it is.
 *
 * Padding those would make them worse, and the content guidelines say so.
 * De-indexing them is defensible but it is a product decision about coverage,
 * not something an audit script should take. So anything between the two
 * numbers is listed as a watchlist and does not fail.
 */
const MIN_UNIQUE_SENTENCES = 3;
const WATCH_UNIQUE_SENTENCES = 8;

/**
 * A page family must be more than a template.
 *
 * Deliberately low. A vehicle record page is mostly a specification by its
 * nature, and demanding that half of it be unique prose would be demanding
 * that it be padded — which is worse than being short. What this catches is
 * the family where there is nothing of substance about the individual entity
 * at all.
 */
const MIN_UNIQUE_SHARE = 0.2;

type Row = {
  page: string;
  kind: string;
  words: number;
  wordsPerSentence: number;
  fernandezHuerta: number;
  unique: number;
  sentences: number;
  /** Thin content only matters on a page that asks to be indexed. */
  indexable: boolean;
};

function readPages(): string[] {
  if (!fs.existsSync(APP_DIR)) {
    console.error(
      "No build found at .next/server/app — run `npm run build` first.",
    );
    process.exit(1);
  }
  return fs
    .readdirSync(APP_DIR, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".html"))
    .map((file) => file.split(path.sep).join("/"));
}

/** Visible prose, with the site-wide chrome removed. */
function prose(html: string): string {
  let text = html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<svg[\s\S]*?<\/svg>/g, " ")
    .replace(/<header[\s\S]*?<\/header>/g, " ")
    .replace(/<footer[\s\S]*?<\/footer>/g, " ")
    .replace(/<nav[\s\S]*?<\/nav>/g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  text = text
    .replace(/<\/(p|li|h1|h2|h3|h4|div|section|td|th|tr)>/g, "\n")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&[a-z]+;/g, " ");

  return text;
}

const VOWELS = "aeiouáéíóúüAEIOUÁÉÍÓÚÜ";

function syllables(word: string): number {
  let count = 0;
  let inGroup = false;
  for (const ch of word) {
    if (VOWELS.includes(ch)) {
      if (!inGroup) count += 1;
      inGroup = true;
    } else {
      inGroup = false;
    }
  }
  return Math.max(1, count);
}

/** Sentences normalised so only wording counts, never the entity's own name. */
function sentenceSet(text: string, name: string): Set<string> {
  const out = new Set<string>();
  for (const line of text.split("\n")) {
    for (const part of line.split(/(?<=[.!?])\s+/)) {
      let s = part.replace(/\s+/g, " ").trim().toLowerCase();
      if ((s.match(/[\p{L}]/gu) ?? []).length < 25) continue;
      if (name) s = s.split(name.toLowerCase()).join("«x»");
      s = s.replace(/\d+([.,]\d+)?/g, "«n»");
      out.add(s);
    }
  }
  return out;
}

function h1(html: string): string {
  const found = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  if (!found) return "";
  return found[1]
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Which template a page came from, so results group by family. */
function kindOf(page: string): string {
  const p = page.replace(/\.html$/, "");
  if (p === "index") return "home";
  if (p.startsWith("_")) return "framework";
  const seg = p.split("/");
  if (seg[0] === "vehiculos")
    return seg.length === 1 ? "hub" : seg.length === 2 ? "vehicle-class" : "vehicle";
  if (seg[0] === "coches-raros") return seg.length === 1 ? "hub" : "rare-car";
  if (seg[0] === "cartas") return seg.length === 1 ? "hub" : "card-set";
  if (seg[0] === "requirements") return "requirement";
  if (seg[0] === "missions") return "mission";
  if (seg[0] === "regions") return "region";
  if (seg[0] === "catalogue") return "catalogue";
  if (["privacidad", "cookies", "terminos", "aviso-legal", "contacto"].includes(seg[0]))
    return "legal";
  return "page";
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function main(): void {
  const pages = readPages();

  // First pass: text and per-page sentence sets, so originality can be
  // measured against the page's own family rather than the whole site.
  const parsed = pages.map((page) => {
    const html = fs.readFileSync(path.join(APP_DIR, page), "utf8");
    const text = prose(html);
    return {
      page,
      kind: kindOf(page),
      text,
      sentences: sentenceSet(text, h1(html)),
      indexable: !/name="robots"[^>]*noindex/.test(html),
    };
  });

  const familyFreq = new Map<string, Map<string, number>>();
  const familySize = new Map<string, number>();
  for (const { kind, sentences } of parsed) {
    familySize.set(kind, (familySize.get(kind) ?? 0) + 1);
    const freq = familyFreq.get(kind) ?? new Map<string, number>();
    for (const s of sentences) freq.set(s, (freq.get(s) ?? 0) + 1);
    familyFreq.set(kind, freq);
  }

  const rows: Row[] = [];
  for (const { page, kind, text, sentences, indexable } of parsed) {
    const words = text.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) ?? [];
    if (words.length < 40) continue;

    const units = text
      .split(/[.!?¡¿…\n]+/)
      .map((s) => s.trim())
      .filter((s) => (s.match(/[\p{L}]/gu) ?? []).length > 0);

    const syl = words.reduce((sum, w) => sum + syllables(w), 0);
    const nWords = words.length;
    const nSentences = Math.max(1, units.length);

    const fh =
      206.84 - 0.6 * ((syl / nWords) * 100) - 1.02 * ((nSentences / nWords) * 100);

    const size = familySize.get(kind) ?? 1;
    const freq = familyFreq.get(kind) ?? new Map<string, number>();
    const threshold = Math.max(2, Math.ceil(size * 0.2));
    const unique =
      size < 2
        ? sentences.size
        : [...sentences].filter((s) => (freq.get(s) ?? 0) < threshold).length;

    rows.push({
      page,
      kind,
      words: nWords,
      wordsPerSentence: +(nWords / nSentences).toFixed(1),
      fernandezHuerta: +fh.toFixed(1),
      unique,
      sentences: sentences.size,
      indexable,
    });
  }

  const byKind = new Map<string, Row[]>();
  for (const row of rows) {
    if (row.kind === "framework") continue;
    byKind.set(row.kind, [...(byKind.get(row.kind) ?? []), row]);
  }

  console.log(
    "family".padEnd(15) +
      "pages".padStart(6) +
      "words".padStart(7) +
      "w/sent".padStart(8) +
      "F-H".padStart(7) +
      "uniq/page".padStart(11) +
      "uniq%".padStart(7),
  );

  const problems: string[] = [];

  for (const [kind, group] of [...byKind].sort((a, b) => b[1].length - a[1].length)) {
    const uniqueShare =
      group.reduce((sum, r) => sum + r.unique, 0) /
      Math.max(1, group.reduce((sum, r) => sum + r.sentences, 0));

    console.log(
      kind.padEnd(15) +
        String(group.length).padStart(6) +
        String(median(group.map((r) => r.words))).padStart(7) +
        median(group.map((r) => r.wordsPerSentence)).toFixed(1).padStart(8) +
        median(group.map((r) => r.fernandezHuerta)).toFixed(1).padStart(7) +
        String(median(group.map((r) => r.unique))).padStart(11) +
        (uniqueShare * 100).toFixed(0).padStart(6) +
        "%",
    );

    if (group.length >= 5 && uniqueShare < MIN_UNIQUE_SHARE) {
      problems.push(
        `${kind}: only ${(uniqueShare * 100).toFixed(0)}% of the text is about the ` +
          `individual page (floor ${MIN_UNIQUE_SHARE * 100}%) across ${group.length} pages`,
      );
    }
  }

  const watch: Row[] = [];
  const beforeIndexing: string[] = [];

  /*
   * Every floor applies to pages that ask to be indexed, and is reported
   * rather than failed on pages that do not.
   *
   * Not a loophole — the same rule the unique-sentence threshold already
   * followed, applied to the other two. A noindex page cannot have a thin
   * content problem in the sense that matters, because no search engine is
   * being offered it. What it can have is a problem waiting for whoever flips
   * it on, and that is worth a list of its own: most of the 306 noindex pages
   * here are the English routes waiting for translation, so this is the
   * "fix before you index these" list for each cluster.
   */
  for (const row of rows) {
    if (row.kind === "framework") continue;

    const findings: string[] = [];

    if (row.fernandezHuerta < FH_FLOOR) {
      findings.push(
        `Fernández Huerta ${row.fernandezHuerta} is below the ${FH_FLOOR} floor ` +
          `(${row.wordsPerSentence} words a sentence) — shorten the sentences`,
      );
    }
    if (row.words < MIN_WORDS) {
      findings.push(`${row.words} words of prose, under the ${MIN_WORDS} floor`);
    }
    if (row.unique < MIN_UNIQUE_SENTENCES) {
      findings.push(
        `only ${row.unique} sentence(s) of ${row.sentences} are about this page, ` +
          `under the ${MIN_UNIQUE_SENTENCES} floor`,
      );
    }

    if (findings.length > 0) {
      const target = row.indexable ? problems : beforeIndexing;
      for (const finding of findings) target.push(`${row.page}: ${finding}`);
      continue;
    }

    if (row.indexable && row.unique < WATCH_UNIQUE_SENTENCES) watch.push(row);
  }

  const indexable = rows.filter((r) => r.indexable && r.kind !== "framework");
  console.log(
    `\n${rows.length} pages measured — ${indexable.length} indexable, ` +
      `${rows.length - indexable.length} noindex.`,
  );

  if (watch.length > 0) {
    console.log(
      `\nWatchlist: ${watch.length} indexable page(s) with fewer than ` +
        `${WATCH_UNIQUE_SENTENCES} sentences of their own. Not a failure — short, honest ` +
        `records read this way, and padding them would be worse. Listed so the tail ` +
        `stays visible:`,
    );
    const byKind = new Map<string, Row[]>();
    for (const row of watch) byKind.set(row.kind, [...(byKind.get(row.kind) ?? []), row]);
    for (const [kind, group] of [...byKind].sort((a, b) => b[1].length - a[1].length)) {
      const worst = [...group]
        .sort((a, b) => a.unique - b.unique)
        .slice(0, 3)
        .map((r) => `${r.page.replace(/\.html$/, "")} (${r.unique})`);
      console.log(`  ${kind.padEnd(14)} ${String(group.length).padStart(4)} pages   thinnest: ${worst.join(", ")}`);
    }
  }

  if (beforeIndexing.length > 0) {
    console.log(
      `\nFix before indexing: ${beforeIndexing.length} finding(s) on noindex pages. ` +
        `Not a failure while they stay out of the index:`,
    );
    for (const finding of beforeIndexing) console.log(`  - ${finding}`);
  }

  if (problems.length === 0) {
    console.log(
      "\nNo indexable page is below the readability, depth or originality floor.",
    );
    return;
  }

  console.log(`\n${problems.length} finding(s) on indexable pages:`);
  for (const problem of problems) console.log(`  - ${problem}`);
  process.exitCode = 1;
}

main();
