import { describe, expect, it } from "vitest";

import {
  headingId,
  parseBody,
  parseInline,
  parsePost,
  PostParseError,
} from "@/lib/posts-core";
import { getAllPosts } from "@/lib/posts";

import { checkPosts } from "../scripts/check-posts";

/**
 * Guides and news. The build already refuses a bad post (validate runs
 * scripts/check-posts.ts), so these pin the format's rules rather than
 * re-checking every file: two sources, the answer first, no raw HTML.
 */

const HEADER = {
  kind: "guia",
  title: "Una guía de prueba de GTA 6",
  description:
    "Una descripción de prueba con la longitud justa para pasar el mínimo de ochenta caracteres.",
  summary: "La respuesta va primero, en una o dos frases cortas.",
  datePublished: "2026-12-16T10:00:00+05:00",
  dateModified: "2026-12-16T10:00:00+05:00",
  sources: [
    { publisher: "Uno", title: "Fuente uno", url: "https://uno.test/a", date: "2026-12-01" },
    { publisher: "Dos", title: "Fuente dos", url: "https://dos.test/b", date: "2026-12-02" },
  ],
};

const file = (header: object, body: string) =>
  `---\n${JSON.stringify(header)}\n---\n${body}`;

describe("the post format", () => {
  it("parses a valid post and derives its URL from the file name", () => {
    const post = parsePost("una-guia.md", file(HEADER, "Respuesta.\n\n## ¿Qué es?\n\nTexto."));
    expect(post.path).toBe("/guias/una-guia");
    expect(post.blocks[1]).toMatchObject({ type: "h2", id: "que-es" });
  });

  it("refuses a post with one source", () => {
    expect(() =>
      parsePost("x.md", file({ ...HEADER, sources: HEADER.sources.slice(0, 1) }, "Respuesta.")),
    ).toThrow(PostParseError);
  });

  it("refuses a body that does not open with the answer", () => {
    expect(() => parsePost("x.md", file(HEADER, "## Un título\n\nTexto."))).toThrow(
      PostParseError,
    );
  });

  it("refuses a file name that is not an ASCII slug", () => {
    expect(() => parsePost("guía.md", file(HEADER, "Respuesta."))).toThrow(PostParseError);
  });

  it("keeps raw HTML as text", () => {
    const [block] = parseBody("<script>alert(1)</script>");
    expect(block).toEqual({
      type: "p",
      content: [{ type: "text", text: "<script>alert(1)</script>" }],
    });
  });

  it("reads bold, links, lists and tables", () => {
    expect(parseInline("**a** [b](/c)")).toEqual([
      { type: "strong", children: [{ type: "text", text: "a" }] },
      { type: "text", text: " " },
      { type: "link", href: "/c", children: [{ type: "text", text: "b" }] },
    ]);
    const blocks = parseBody("- uno\n- dos\n\n| A | B |\n|---|---|\n| 1 | 2 |");
    expect(blocks.map((block) => block.type)).toEqual(["ul", "table"]);
  });

  it("makes ASCII anchors from Spanish headings", () => {
    expect(headingId("¿Cuánto dan las joyerías?")).toBe("cuanto-dan-las-joyerias");
  });
});

describe("the published posts", () => {
  it("all pass the build's own check", () => {
    expect(checkPosts(process.cwd()).issues).toEqual([]);
  });

  it("each have a unique URL", () => {
    const paths = getAllPosts().map((post) => post.path);
    expect(new Set(paths).size).toBe(paths.length);
  });
});
