import { z } from "zod";

/**
 * Guides and news: the site's dated writing, one file per post.
 *
 * Everything else on this site is a database page generated from validated
 * data. Posts are the exception, so they get their own format, kept as simple
 * as a daily writer needs it to be:
 *
 *   content/posts/<slug>.md
 *
 *   ---
 *   { "kind": "guia", "title": "…", … }      <- JSON, checked by the schema
 *   ---
 *   Body in a small Markdown subset.          <- see parseBody()
 *
 * The file name is the slug, so a post's URL is decided by naming its file:
 * `content/posts/trucos-gta-6.md` with kind "guia" is `/guias/trucos-gta-6`.
 *
 * JSON rather than YAML for the header because the project has no YAML parser
 * and a header that parses differently from how it reads is worse than one
 * with quotes in it. The body is Markdown because prose in a JSON string is
 * unreadable to edit.
 *
 * This module is pure — no `fs`, no `server-only`, no path aliases — so the
 * build gate (`scripts/validate-content.ts`), the tests and the pages all read
 * posts through the same parser and cannot disagree about what a file means.
 */

export const POST_KINDS = ["guia", "noticia"] as const;
export type PostKind = (typeof POST_KINDS)[number];

/** Where each kind lives. The two route folders under app/(static). */
export const POST_BASE: Readonly<Record<PostKind, string>> = {
  guia: "/guias",
  noticia: "/noticias",
};

export function postPath(kind: PostKind, slug: string): string {
  return `${POST_BASE[kind]}/${slug}`;
}

/** Same rule as every other slug here: ASCII, lowercase, hyphenated. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * A moment, with its offset, so "published at 10:00 in Karachi" and the date
 * a reader sees cannot drift apart. Seconds optional.
 */
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HTTPS_URL = /^https:\/\/[^\s"<>]+$/;

const SourceSchema = z.strictObject({
  /** The outlet, as it names itself: "Infobae", "GitHub". */
  publisher: z.string().min(2).max(60),
  /** The page's own title, or a short faithful description of it. */
  title: z.string().min(5).max(200),
  url: z.string().regex(HTTPS_URL, "sources need an https URL"),
  /** When the source was published, not when we read it. */
  date: z.string().regex(DATE, "source dates are YYYY-MM-DD"),
});

const RelatedSchema = z.strictObject({
  href: z.string().regex(/^\/[a-z0-9/-]*$/, "related links are internal paths"),
  label: z.string().min(3).max(60),
  note: z.string().min(3).max(140).optional(),
});

const FaqSchema = z.strictObject({
  q: z.string().min(8).max(140),
  a: z.string().min(20).max(600),
});

export const PostHeaderSchema = z.strictObject({
  kind: z.enum(POST_KINDS),
  /** The <title>. 65 is the site-wide budget, checked by audit:html too. */
  title: z.string().min(15).max(65),
  /** The visible headline, when it should differ from the title. */
  h1: z.string().min(15).max(120).optional(),
  /** Meta description. Google shows about 155–160 characters. */
  description: z.string().min(80).max(160),
  /**
   * The answer, in one or two sentences, shown under the headline. The
   * guidelines' first rule: answer in the first sentence.
   */
  summary: z.string().min(40).max(320),
  datePublished: z.string().regex(DATETIME, "use 2026-12-16T10:00:00+05:00"),
  dateModified: z.string().regex(DATETIME, "use 2026-12-16T10:00:00+05:00"),
  /** At least two: a post resting on one source is that source's post. */
  sources: z.array(SourceSchema).min(2),
  related: z.array(RelatedSchema).max(6).default([]),
  faq: z.array(FaqSchema).max(8).default([]),
});

export type PostHeader = z.infer<typeof PostHeaderSchema>;
export type PostSource = PostHeader["sources"][number];

/* ------------------------------------------------------------------ body -- */

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] };

export type Block =
  | { type: "h2"; id: string; text: string; content: Inline[] }
  | { type: "h3"; text: string; content: Inline[] }
  | { type: "p"; content: Inline[] }
  | { type: "note"; content: Inline[] }
  | { type: "ul"; items: Inline[][] }
  | { type: "ol"; items: Inline[][] }
  | { type: "table"; head: Inline[][]; rows: Inline[][][] };

export type Post = PostHeader & {
  slug: string;
  path: string;
  blocks: Block[];
  /** Every link in the body, for the build gate to check. */
  links: string[];
  words: number;
};

export class PostParseError extends Error {
  readonly file: string;
  readonly issues: string[];

  constructor(file: string, issues: string[]) {
    super(`${file}: ${issues.join("; ")}`);
    this.file = file;
    this.issues = issues;
  }
}

/**
 * The Markdown this site accepts, and nothing more:
 *
 *   ## Heading / ### Subheading
 *   - bullet          1. numbered
 *   | table | row |   (first row is the header, second is |---|---|)
 *   > note            (a highlighted aside: a warning, a disagreement)
 *   **bold** and [link text](/internal-path or https://…)
 *
 * Paragraphs are separated by a blank line. No raw HTML, on purpose: the body
 * is rendered as React elements, never injected, so a post cannot carry a
 * script or an iframe whatever its text says.
 */
export function parseBody(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  const usedIds = new Set<string>();

  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    blocks.push({ type: "p", content: parseInline(paragraph.join(" ")) });
    paragraph = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line === "") {
      flushParagraph();
      continue;
    }

    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      const text = heading[2].trim();
      const content = parseInline(text);
      const plain = plainText(content);
      if (heading[1] === "##") {
        blocks.push({ type: "h2", id: uniqueId(plain, usedIds), text: plain, content });
      } else {
        blocks.push({ type: "h3", text: plain, content });
      }
      continue;
    }

    if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      flushParagraph();
      const ordered = /^\d+\.\s+/.test(line);
      const marker = ordered ? /^\d+\.\s+/ : /^[-*]\s+/;
      const items: Inline[][] = [];
      while (i < lines.length && marker.test(lines[i].trim())) {
        items.push(parseInline(lines[i].trim().replace(marker, "")));
        i++;
      }
      i--;
      blocks.push(ordered ? { type: "ol", items } : { type: "ul", items });
      continue;
    }

    if (line.startsWith("|")) {
      flushParagraph();
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = lines[i]
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim());
        // The |---|---| separator row carries no content.
        if (!cells.every((cell) => /^:?-{3,}:?$/.test(cell))) rows.push(cells);
        i++;
      }
      i--;
      const [head = [], ...body] = rows;
      blocks.push({
        type: "table",
        head: head.map(parseInline),
        rows: body.map((row) => row.map(parseInline)),
      });
      continue;
    }

    if (line.startsWith(">")) {
      flushParagraph();
      const parts: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        parts.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      i--;
      blocks.push({ type: "note", content: parseInline(parts.join(" ")) });
      continue;
    }

    paragraph.push(line);
  }

  flushParagraph();
  return blocks;
}

const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)/;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let buffer = "";
  let i = 0;

  const flush = () => {
    if (buffer) out.push({ type: "text", text: buffer });
    buffer = "";
  };

  while (i < text.length) {
    if (text.startsWith("**", i)) {
      const end = text.indexOf("**", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ type: "strong", children: parseInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    if (text[i] === "[") {
      const match = LINK.exec(text.slice(i));
      if (match) {
        flush();
        out.push({ type: "link", href: match[2], children: parseInline(match[1]) });
        i += match[0].length;
        continue;
      }
    }

    buffer += text[i];
    i++;
  }

  flush();
  return out;
}

export function plainText(nodes: readonly Inline[]): string {
  return nodes
    .map((node) => (node.type === "text" ? node.text : plainText(node.children)))
    .join("");
}

function collectLinks(nodes: readonly Inline[], out: string[]): void {
  for (const node of nodes) {
    if (node.type === "link") out.push(node.href);
    if (node.type !== "text") collectLinks(node.children, out);
  }
}

export function blockLinks(blocks: readonly Block[]): string[] {
  const out: string[] = [];
  for (const block of blocks) {
    switch (block.type) {
      case "h2":
      case "h3":
      case "p":
      case "note":
        collectLinks(block.content, out);
        break;
      case "ul":
      case "ol":
        for (const item of block.items) collectLinks(item, out);
        break;
      case "table":
        for (const cell of block.head) collectLinks(cell, out);
        for (const row of block.rows) for (const cell of row) collectLinks(cell, out);
        break;
    }
  }
  return out;
}

function blockText(block: Block): string {
  switch (block.type) {
    case "h2":
    case "h3":
      return block.text;
    case "p":
    case "note":
      return plainText(block.content);
    case "ul":
    case "ol":
      return block.items.map(plainText).join(" ");
    case "table":
      return [...block.head, ...block.rows.flat()].map(plainText).join(" ");
  }
}

/** ASCII anchor for a heading, so a section can be linked to. */
export function headingId(text: string): string {
  return (
    text
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/g, "") || "seccion"
  );
}

function uniqueId(text: string, used: Set<string>): string {
  const base = headingId(text);
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  used.add(id);
  return id;
}

/** Splits `---\n{json}\n---\nbody`. */
export function splitFile(source: string): { header: string; body: string } | null {
  const text = source.replace(/^﻿/, "").replace(/\r\n/g, "\n");
  if (!text.startsWith("---\n")) return null;
  const end = text.indexOf("\n---\n", 4);
  if (end === -1) return null;
  return { header: text.slice(4, end), body: text.slice(end + 5) };
}

/**
 * One file in, one checked post out — or a PostParseError listing every
 * problem with it, so a broken post fails the build with a reason.
 */
export function parsePost(fileName: string, source: string): Post {
  const issues: string[] = [];
  const slug = fileName.replace(/\.md$/, "");

  if (!fileName.endsWith(".md")) issues.push("posts are .md files");
  if (!SLUG_PATTERN.test(slug)) {
    issues.push(`file name "${slug}" is not an ASCII slug (a-z, 0-9, hyphens)`);
  }

  const parts = splitFile(source);
  if (!parts) throw new PostParseError(fileName, ["missing the --- JSON --- header"]);

  let raw: unknown;
  try {
    raw = JSON.parse(parts.header);
  } catch (error) {
    throw new PostParseError(fileName, [
      `header is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    ]);
  }

  const parsed = PostHeaderSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      issues.push(`${issue.path.join(".") || "header"}: ${issue.message}`);
    }
    throw new PostParseError(fileName, issues);
  }

  const header = parsed.data;
  if (Date.parse(header.dateModified) < Date.parse(header.datePublished)) {
    issues.push("dateModified is earlier than datePublished");
  }

  const blocks = parseBody(parts.body);
  if (blocks.length === 0) issues.push("the body is empty");
  if (blocks[0] && blocks[0].type !== "p") {
    issues.push("the body opens with a paragraph, not a heading or a list");
  }

  const links = [...blockLinks(blocks), ...header.related.map((entry) => entry.href)];
  for (const href of links) {
    if (!href.startsWith("/") && !HTTPS_URL.test(href)) {
      issues.push(`link "${href}" is neither an internal path nor an https URL`);
    }
  }

  if (issues.length > 0) throw new PostParseError(fileName, issues);

  const words = blocks
    .map(blockText)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    ...header,
    slug,
    path: postPath(header.kind, slug),
    blocks,
    links,
    words,
  };
}

/** Newest first; ties broken by slug so the order is stable. */
export function sortPosts<T extends Pick<Post, "datePublished" | "slug">>(
  posts: readonly T[],
): T[] {
  return [...posts].sort(
    (a, b) =>
      Date.parse(b.datePublished) - Date.parse(a.datePublished) ||
      a.slug.localeCompare(b.slug),
  );
}

/** "YYYY-MM-DD" in the post's own offset, for formatDate(). */
export function calendarDate(datetime: string): string {
  return datetime.slice(0, 10);
}

/** Minutes to read, rounded up, at a relaxed 200 words a minute. */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.ceil(words / 200));
}
