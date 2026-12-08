/**
 * Accessibility and SEO audit of the built HTML.
 *
 *   npm run build && npm run audit:html
 *
 * This reads the prerendered pages in .next/server/app, so it checks what a
 * crawler and a screen reader are actually served rather than what the source
 * looks like.
 *
 * It is regex-based, which is a real limitation worth stating: it cannot
 * resolve a label that wraps its input without a `for`, and it does not know
 * about ARIA relationships built at runtime. So it is tuned to be quiet about
 * the uncertain cases and loud about the ones it can be sure of. It replaces
 * no part of testing on a real device with a real screen reader; it catches
 * the regressions that are cheap to catch.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const APP_DIR = path.join(ROOT, ".next", "server", "app");

/**
 * The only hosts this site may link out to, and why each one is unavoidable.
 *
 * Everything else is named in text instead. See the outbound-links check in
 * `auditPage` for the reasoning; the short version is that the ~300 guide
 * sites this site cites are the same ones it competes with, and naming a
 * source is enough for a reader to check it.
 *
 * Do not add a host here to make a page nicer. Add one only when leaving the
 * link out would breach a licence, strip credit from someone whose work is
 * displayed, or break a disclosure Google's AdSense terms require.
 */
const OUTBOUND_ALLOWED: ReadonlyArray<{ host: string; why: string }> = [
  // CC BY 4.0 on the map tiles, the landmark coordinates and every photo.
  // The licence requires credit, with a link to the source and the licence.
  { host: "map.gtadb.org", why: "CC BY attribution — map tiles, data, photos" },
  { host: "gtadb.org", why: "CC BY attribution" },
  { host: "creativecommons.org", why: "the licence deed the credit points at" },

  // Embedded video belongs to whoever made it. The player is click-to-load on
  // a nocookie host, and the credit link is how the creator is paid in kind.
  { host: "youtube.com", why: "credit for an embedded video" },
  { host: "youtube-nocookie.com", why: "the embed host itself" },

  // Required by Google's AdSense policies on /privacy and /cookies: the
  // vendor disclosure, both opt-outs, and Google's own policies.
  { host: "google.com", why: "AdSense: Ads Settings opt-out" },
  { host: "policies.google.com", why: "AdSense: Google's privacy policies" },
  { host: "aboutads.info", why: "AdSense: the aboutads.info opt-out" },
  { host: "youronlinechoices.eu", why: "AdSense: the EU opt-out" },

  // Named in the privacy policy as processors, so a reader can check them.
  { host: "plausible.io", why: "named as the analytics processor" },
  { host: "vercel.com", why: "named as the host" },

  /*
   * Google Tag Manager. Allowed because /privacidad and /cookies both name it,
   * say that it sets cookies, say which ones, and carry the consent control
   * that governs it — which is the condition this list exists to enforce, not
   * a formality. If that disclosure is ever removed, remove this line with it
   * and let the audit fail: an undisclosed cookie-setting vendor is an AdSense
   * policy breach, and the failure is the point.
   */
  { host: "googletagmanager.com", why: "GTM: disclosed on /privacidad and /cookies, consent-gated" },
];

type Finding = { page: string; level: "error" | "warn"; message: string };

const findings: Finding[] = [];

function report(page: string, level: Finding["level"], message: string): void {
  findings.push({ page, level, message });
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function findHtmlFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];

  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return findHtmlFiles(full);
    return entry.isFile() && entry.name.endsWith(".html") ? [full] : [];
  });
}

/** Everything a reader would actually read, with markup and scripts removed. */
function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;|&#\d+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tagsOf(html: string, tag: string): string[] {
  const pattern = new RegExp(`<${tag}\\b[^>]*>`, "gi");
  return html.match(pattern) ?? [];
}

/**
 * Decodes the entities the renderer writes, so lengths are measured on the
 * text a search engine actually shows.
 *
 * Without this, an apostrophe counts as the six characters of `&#x27;` and a
 * perfectly sized title gets reported as too long — which it did.
 */
function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(Number(dec)),
    )
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    // Last, so a double-encoded entity is not decoded twice.
    .replace(/&amp;/g, "&");
}

function attr(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\b${name}="([^"]*)"`, "i"));
  return match ? decodeEntities(match[1]) : null;
}

function has(tag: string, name: string): boolean {
  return new RegExp(`\\b${name}[=\\s>]`, "i").test(tag);
}

/* -------------------------------------------------------------------------- */
/* Checks                                                                     */
/* -------------------------------------------------------------------------- */

/** Minimum readable text before a page counts as thin. */
const THIN_PAGE_CHARS = 600;

const TITLE_MAX = 65;
const DESCRIPTION_MIN = 70;
const DESCRIPTION_MAX = 165;

/**
 * The narrowest phone the brief asks us to work at.
 *
 * Anything forced wider than this at page level will push the document
 * sideways, and horizontal scroll on a checklist is miserable: you tick an
 * item, the page drifts, and the next tap lands somewhere else.
 */
const NARROWEST_PHONE = 360;

/**
 * Responsive hazards visible in the markup.
 *
 * This cannot replace opening the site on a handset — the brief says as much,
 * and it is right. What it can do is catch the two things that cause almost
 * all horizontal overflow, which are a fixed pixel width wider than a phone
 * and a table with nothing to scroll it. Those are mechanical, so they
 * should not wait for somebody to notice them on a train.
 */
function auditResponsive(page: string, html: string): void {
  /* Inline widths. `style="width:420px"` ignores every breakpoint. */
  for (const match of html.matchAll(
    /style="[^"]*?\bwidth:\s*(\d+(?:\.\d+)?)px/gi,
  )) {
    const width = Number(match[1]);
    if (width > NARROWEST_PHONE) {
      report(
        page,
        "warn",
        `inline width:${width}px is wider than a ${NARROWEST_PHONE}px phone`,
      );
      break;
    }
  }

  /* Tailwind arbitrary widths, which are equally absolute. */
  for (const match of html.matchAll(/\b(?:min-)?w-\[(\d+(?:\.\d+)?)px\]/g)) {
    const width = Number(match[1]);
    if (width > NARROWEST_PHONE) {
      report(
        page,
        "warn",
        `w-[${width}px] is wider than a ${NARROWEST_PHONE}px phone`,
      );
      break;
    }
  }

  /*
   * A table needs something that scrolls, or it drags the page with it.
   * Checked by looking at the markup just before the table rather than
   * parsing the tree: a wrapper more than 400 characters away is not the
   * wrapper.
   */
  for (const match of html.matchAll(/<table\b/gi)) {
    const before = html.slice(Math.max(0, match.index - 400), match.index);
    if (!/overflow-x-auto|overflow-auto|overflow-x-scroll/.test(before)) {
      report(page, "warn", "a <table> has no horizontal scroll container");
      break;
    }
  }
}

/**
 * Images that will shift the page as they load.
 *
 * An <img> with no dimensions is laid out at zero height, then jumps to its
 * real size when the bytes arrive, moving everything below it. On a
 * checklist that means the row under your thumb is not the row you tapped.
 * next/image sets these automatically, so a bare one is usually hand-written.
 */
function auditLayoutStability(page: string, html: string): void {
  for (const tag of tagsOf(html, "img")) {
    /*
     * An absolutely positioned image cannot shift anything: it is taken out
     * of flow and stretched to a parent that already has a size. next/image
     * with `fill` emits exactly that and deliberately omits width and
     * height, so demanding them here flags correct code.
     *
     * This check caught the hero on its first run, which is the right
     * outcome for a check and the wrong outcome for the hero.
     */
    const filled = /style="[^"]*position:\s*absolute/.test(tag);
    const hasSize =
      filled ||
      (has(tag, "width") && has(tag, "height")) ||
      /style="[^"]*aspect-ratio/.test(tag);
    if (!hasSize) {
      const src = attr(tag, "src") ?? "(no src)";
      report(page, "warn", `<img> without width/height: ${src.slice(0, 60)}`);
      break;
    }
  }
}

/**
 * Every external host must be on OUTBOUND_ALLOWED.
 *
 * Sources are named on the page but not linked. This site cites around 300 GTA
 * guide sites, which are the same sites it competes with for every search, and
 * there is no reason to hand them the click. Naming a source still lets a
 * reader check the claim, and still makes "2 guides agree" mean something,
 * which is the part that carries the weight.
 *
 * The allowlist is not a style preference, it is a list of obligations:
 * licence attribution, credit for embedded work, and the policy links Google's
 * AdSense terms require. Dropping one of those is a breach rather than a
 * tidy-up. Checking it here, against every prerendered page, is what stops the
 * rule from being a convention that somebody quietly breaks by adding an <a>
 * to a component.
 */
function auditOutboundLinks(page: string, html: string): void {
  for (const tag of tagsOf(html, "a")) {
    const href = attr(tag, "href");
    if (!href || !/^https?:\/\//i.test(href)) continue;

    let host: string;
    try {
      host = new URL(href).hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      report(page, "error", `unparseable outbound href: ${href}`);
      continue;
    }

    const allowed = OUTBOUND_ALLOWED.some(
      (entry) => host === entry.host || host.endsWith(`.${entry.host}`),
    );

    if (!allowed) {
      report(
        page,
        "error",
        `outbound link to ${host} — sources are named, not linked. Add it to OUTBOUND_ALLOWED in scripts/audit-html.ts only if something requires the link.`,
      );
    }
  }
}

function auditPage(page: string, html: string): void {
  auditResponsive(page, html);
  auditLayoutStability(page, html);

  /* --- Headings ------------------------------------------------------- */

  const h1s = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi) ?? [];
  if (h1s.length === 0) report(page, "error", "no <h1>");
  if (h1s.length > 1) report(page, "error", `${h1s.length} <h1> elements`);

  const levels = [...html.matchAll(/<h([1-6])\b/gi)].map((match) =>
    Number(match[1]),
  );
  for (let i = 1; i < levels.length; i += 1) {
    if (levels[i] - levels[i - 1] > 1) {
      report(
        page,
        "warn",
        `heading level jumps from h${levels[i - 1]} to h${levels[i]}`,
      );
      break;
    }
  }

  /* --- Title and description ------------------------------------------ */

  const rawTitle = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const title = rawTitle === undefined ? undefined : decodeEntities(rawTitle);
  if (!title) {
    report(page, "error", "no <title>");
  } else if (title.length > TITLE_MAX) {
    report(page, "warn", `title is ${title.length} chars (over ${TITLE_MAX})`);
  }

  const description = tagsOf(html, "meta")
    .filter((tag) => attr(tag, "name") === "description")
    .map((tag) => attr(tag, "content") ?? "")[0];

  if (!description) {
    report(page, "error", "no meta description");
  } else if (description.length < DESCRIPTION_MIN) {
    report(
      page,
      "warn",
      `description is ${description.length} chars (under ${DESCRIPTION_MIN})`,
    );
  } else if (description.length > DESCRIPTION_MAX) {
    report(
      page,
      "warn",
      `description is ${description.length} chars (over ${DESCRIPTION_MAX})`,
    );
  }

  /* --- Canonical and robots ------------------------------------------- */

  const robots = tagsOf(html, "meta")
    .filter((tag) => attr(tag, "name") === "robots")
    .map((tag) => attr(tag, "content") ?? "")[0];

  const noindex = Boolean(robots?.includes("noindex"));

  const canonicals = tagsOf(html, "link").filter(
    (tag) => attr(tag, "rel") === "canonical",
  );

  // Only an indexable page needs a canonical. A 404 in particular must not
  // nominate one: it would be claiming a URL that does not exist is the
  // canonical version of something.
  if (canonicals.length === 0 && !noindex) {
    report(page, "error", "indexable with no canonical link");
  }
  if (canonicals.length > 1) {
    report(page, "error", `${canonicals.length} canonical links`);
  }

  // A noindexed page must still be crawlable: nofollow would stop Google
  // reaching the pages it links to, and robots.txt blocking would stop it
  // seeing the noindex at all.
  if (noindex && robots?.includes("nofollow")) {
    report(page, "error", "noindex combined with nofollow");
  }

  auditOutboundLinks(page, html);

  /* --- Language and viewport ------------------------------------------ */

  if (!/<html[^>]*\blang="/i.test(html)) {
    report(page, "error", "<html> has no lang attribute");
  }

  const viewport = tagsOf(html, "meta").some(
    (tag) => attr(tag, "name") === "viewport",
  );
  if (!viewport) report(page, "error", "no viewport meta");

  /* --- Form controls -------------------------------------------------- */

  // Wrapping a control in its own <label> is valid and needs no `for`, so
  // collect those first. Labels do not nest, so a non-greedy match is safe.
  const wrappedControls = new Set(
    [...html.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)].flatMap(
      ([, inner]) => [
        ...tagsOf(inner, "input"),
        ...tagsOf(inner, "textarea"),
        ...tagsOf(inner, "select"),
      ],
    ),
  );

  for (const tag of [
    ...tagsOf(html, "input"),
    ...tagsOf(html, "textarea"),
    ...tagsOf(html, "select"),
  ]) {
    const type = attr(tag, "type");
    if (type === "hidden") continue;

    const labelled =
      has(tag, "aria-label") ||
      has(tag, "aria-labelledby") ||
      has(tag, "title") ||
      wrappedControls.has(tag) ||
      // A `for="id"` label elsewhere in the document.
      (attr(tag, "id") !== null &&
        new RegExp(`<label[^>]*\\bfor="${attr(tag, "id")}"`, "i").test(html));

    if (!labelled) {
      report(
        page,
        "error",
        `${type ?? "control"} with no label, aria-label or aria-labelledby`,
      );
    }
  }

  /* --- Buttons and links ---------------------------------------------- */

  const emptyButtons = [
    ...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi),
  ].filter(([, attrs, inner]) => {
    if (/aria-label=/i.test(attrs)) return false;
    // An aria-hidden glyph is not a name, so strip those before checking.
    const text = visibleText(inner.replace(/<[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/[^>]+>/gi, " "));
    return text === "";
  });

  if (emptyButtons.length > 0) {
    report(
      page,
      "error",
      `${emptyButtons.length} button(s) with no accessible name`,
    );
  }

  for (const tag of tagsOf(html, "img")) {
    if (!has(tag, "alt")) report(page, "error", "<img> with no alt attribute");
  }

  // An external link opened in a new tab needs noopener.
  for (const tag of tagsOf(html, "a")) {
    if (attr(tag, "target") === "_blank") {
      const rel = attr(tag, "rel") ?? "";
      if (!rel.includes("noopener")) {
        report(page, "error", 'target="_blank" without rel="noopener"');
      }
    }
  }

  /* --- Thin pages ------------------------------------------------------ */

  const text = visibleText(html);
  if (!noindex && text.length < THIN_PAGE_CHARS) {
    report(
      page,
      "error",
      `indexable but thin: ${text.length} chars of text (under ${THIN_PAGE_CHARS})`,
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Run                                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Prove the responsive checks can still fire before trusting them.
 *
 * The site currently has no tables, no arbitrary pixel widths and 151 images
 * that all carry dimensions, so these checks correctly find nothing. That is
 * indistinguishable, from the outside, from a regex that stopped matching —
 * and "0 warnings" from a broken check is worse than no check, because it
 * reads as a clean bill of health.
 *
 * So the audit runs itself against known-bad markup first and refuses to
 * report anything unless each check produced the finding it should.
 */
function selfTest(): string[] {
  const broken: string[] = [];
  const before = findings.length;

  /*
   * `want: "finding"` is markup that must be reported; `want: "silence"` is
   * markup that must not be. The negative cases matter as much here: an
   * allowlist check that fired on everything would also show up as a passing
   * positive test, and would then condemn every legitimate credit link.
   */
  const cases: {
    name: string;
    html: string;
    want: "finding" | "silence";
    expected?: RegExp;
  }[] = [
    {
      name: "inline width",
      html: '<div style="width: 900px"></div>',
      want: "finding",
      expected: /inline width/,
    },
    {
      name: "arbitrary width",
      html: '<div class="w-[800px]"></div>',
      want: "finding",
      expected: /w-\[800px\]/,
    },
    {
      name: "unscrollable table",
      html: "<div><table><tr><td>x</td></tr></table></div>",
      want: "finding",
      expected: /table/,
    },
    {
      name: "unsized image",
      html: '<img src="/a.jpg">',
      want: "finding",
      expected: /without width\/height/,
    },
    {
      name: "outbound link to a source site",
      html: '<a href="https://www.powerpyx.com/gta-6-trophy-guide/">PowerPyx</a>',
      want: "finding",
      expected: /outbound link to powerpyx\.com/,
    },
    {
      name: "outbound link to a licence credit",
      html: '<a href="https://map.gtadb.org">gtadb.org</a>',
      want: "silence",
    },
    {
      name: "outbound link to a subdomain of an allowed host",
      html: '<a href="https://policies.google.com/privacy">Google</a>',
      want: "silence",
    },
    {
      name: "internal link",
      html: '<a href="/trofeos">Trophies</a>',
      want: "silence",
    },
  ];

  for (const { name, html, want, expected } of cases) {
    const mark = findings.length;
    auditResponsive("(self-test)", html);
    auditLayoutStability("(self-test)", html);
    auditOutboundLinks("(self-test)", html);
    const produced = findings.slice(mark).map((message) => message.message);

    if (want === "finding") {
      if (!produced.some((message) => expected!.test(message))) {
        broken.push(name);
      }
    } else if (produced.some((message) => /outbound link/.test(message))) {
      broken.push(`${name} (reported when it should not)`);
    }
  }

  // Drop the self-test findings; they are not findings about the site.
  findings.length = before;
  return broken;
}

function main(): void {
  const broken = selfTest();
  if (broken.length > 0) {
    console.error(
      `Self-test failed: ${broken.join(", ")}.\n` +
        "Fix these before trusting this audit's result.",
    );
    process.exitCode = 1;
    return;
  }

  const files = findHtmlFiles(APP_DIR);

  if (files.length === 0) {
    console.error(
      "No prerendered HTML found. Run `npm run build` first.\n" +
        `Looked in ${APP_DIR}`,
    );
    process.exitCode = 1;
    return;
  }

  let skipped = 0;

  for (const file of files) {
    const page =
      "/" +
      path
        .relative(APP_DIR, file)
        .replace(/\\/g, "/")
        .replace(/\.html$/, "")
        .replace(/^index$/, "");

    // Next generates its own static 500 shell at _global-error.html. It is
    // framework output, not a page we author — app/global-error.tsx is the
    // boundary that actually renders at runtime — so auditing it only
    // produces findings nothing in this repo can fix.
    if (page === "/_global-error") {
      skipped += 1;
      continue;
    }

    auditPage(page, fs.readFileSync(file, "utf8"));
  }

  if (skipped > 0) {
    console.log(
      `(Skipped ${skipped} framework-generated page(s): Next's own static 500 shell.)`,
    );
  }

  const errors = findings.filter((finding) => finding.level === "error");
  const warnings = findings.filter((finding) => finding.level === "warn");

  console.log(`\nAudited ${files.length} prerendered pages.\n`);

  const byPage = new Map<string, Finding[]>();
  for (const finding of findings) {
    byPage.set(finding.page, [...(byPage.get(finding.page) ?? []), finding]);
  }

  for (const [page, list] of [...byPage.entries()].sort()) {
    console.log(`  ${page || "/"}`);
    for (const finding of list) {
      console.log(
        `    ${finding.level === "error" ? "ERROR" : "warn "} ${finding.message}`,
      );
    }
  }

  console.log(
    `\n${errors.length} error(s), ${warnings.length} warning(s).\n`,
  );

  if (errors.length > 0) process.exitCode = 1;
}

main();
