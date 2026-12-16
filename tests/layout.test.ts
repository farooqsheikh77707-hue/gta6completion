import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Guards the canvas.
 *
 * Since M1 the root layout imposes no max-width, so a page that forgets its
 * <Container> renders edge to edge on a 1440px screen. That is invisible in
 * tests, invisible in the HTML audit, and I shipped exactly that bug once
 * already — app/share/page.tsx has an early return for a damaged link which
 * went full-bleed because only the main return was wrapped.
 *
 * So: every page must declare a width, and the expected width is written
 * down here rather than inferred, which means changing one is a deliberate
 * edit to this file.
 */

const APP = join(process.cwd(), "app");

/** Width per route. `reading` is the component default and may be implicit. */
const EXPECTED: Record<string, "reading" | "content" | "wide"> = {
  "page.tsx": "content", // homepage
  "actividades/page.tsx": "content",
  // Prose, read top to bottom, so it takes the narrow measure.
  "cambios/page.tsx": "reading",
  "catalogo/page.tsx": "content",
  "catalogo/[category]/page.tsx": "content",
  "coleccionables/page.tsx": "content",
  "coleccionables/[category]/page.tsx": "content",
  // Card pages are checklists with filter rows and stat grids, so they take
  // the same measure as every other checklist rather than the prose width.
  "cartas/page.tsx": "content",
  "cartas/[set]/page.tsx": "content",
  "cartas/codigos-de-cajas-fuertes/page.tsx": "content",
  "cartas/que-se-pueden-perder/page.tsx": "content",
  "cartas/mas-valiosas/page.tsx": "content",
  // Vehicle pages are searchable lists with stat grids, same measure as
  // every other list on the site.
  "vehiculos/page.tsx": "content",
  "vehiculos/[class]/page.tsx": "content",
  // The 281 one-offs, moved out of the vehicles subtree to their own route.
  "coches-raros/page.tsx": "content",
  // An individual vehicle page is a fact grid, a spawn, and lists of related
  // models — not prose — so it takes the list measure too.
  "vehiculos/[class]/[vehicle]/page.tsx": "content",
  "coches-raros/[vehicle]/page.tsx": "content",
  "gta-6-100-por-ciento/page.tsx": "content",
  // The map takes the widest measure on the site: it is a workspace with a
  // sidebar, not a document.
  "mapa/page.tsx": "wide",
  "que-se-puede-perder/page.tsx": "content",
  "misiones/page.tsx": "content",
  // Mission walkthroughs are prose to read while playing, so they take the
  // narrow reading width like requirement pages do.
  "misiones/[slug]/page.tsx": "reading",
  // Region pages are image-led, so they need the room a gallery wants.
  "regiones/page.tsx": "content",
  "regiones/[slug]/page.tsx": "content",
  // Guides and news. The indexes are lists of cards, so they take the list
  // measure; a post is prose read top to bottom, so it takes the reading one.
  "guias/page.tsx": "content",
  "guias/[slug]/page.tsx": "reading",
  "noticias/page.tsx": "content",
  "noticias/[slug]/page.tsx": "reading",
  "trofeos/page.tsx": "content",
  "que-hacer-ahora/page.tsx": "content",
  "como-funciona/page.tsx": "reading",
  "overlay-streaming/page.tsx": "reading",
  "requisitos/[slug]/page.tsx": "reading",
  "atascado-en-el-99/page.tsx": "reading",
  "completado-real/page.tsx": "reading",
  // The legal pages are prose, read top to bottom, so they take the narrow
  // measure like every other prose page here.
  "privacidad/page.tsx": "reading",
  "cookies/page.tsx": "reading",
  "terminos/page.tsx": "reading",
  "aviso-legal/page.tsx": "reading",
  "contacto/page.tsx": "reading",
  "map/page.tsx": "wide",
  "buscar/page.tsx": "wide",
  "share/page.tsx": "reading",
};

function findPages(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) findPages(path, out);
    else if (entry.name === "page.tsx") out.push(path);
  }
  return out;
}

/** Route-group folders like `(tracker)` do not appear in the URL. */
function routeKey(absolute: string): string {
  return absolute
    .slice(APP.length + 1)
    .split(/[\\/]/)
    .filter((part) => !(part.startsWith("(") && part.endsWith(")")))
    .join("/");
}

const pages = findPages(APP).map((path) => ({
  key: routeKey(path),
  source: readFileSync(path, "utf8"),
}));

/**
 * Just the default-exported page component's body: from `export default` up
 * to the next top-level declaration, so helper components defined below the
 * page are not counted as part of it.
 */
function defaultExportBody(source: string): string {
  const start = source.lastIndexOf("\nexport default");
  if (start === -1) return source;

  const tail = source.slice(start + 1);
  // The page's own closing brace is followed by the next top-level `function`
  // or `const`. Skip the export line itself before looking.
  const firstLineEnd = tail.indexOf("\n");
  const rest = tail.slice(firstLineEnd);
  const next = rest.search(/\n(function|const) /);

  return next === -1 ? tail : tail.slice(0, firstLineEnd + next);
}

function declaredWidth(source: string): string | null {
  const explicit = source.match(/<Container width="(\w+)">/);
  if (explicit) return explicit[1];
  if (source.includes("<Container>")) return "reading";
  return null;
}

describe("the page canvas", () => {
  it("finds every page", () => {
    // A sanity check on the walk itself, so a broken glob cannot make the
    // rest of this file pass by testing nothing.
    expect(pages.length).toBeGreaterThanOrEqual(18);
  });

  it("gives every page a container", () => {
    for (const page of pages) {
      expect(
        declaredWidth(page.source),
        `${page.key} has no <Container>, so it renders full-bleed`,
      ).not.toBeNull();
    }
  });

  it("uses the width each route is meant to have", () => {
    for (const page of pages) {
      const expected = EXPECTED[page.key];

      expect(expected, `${page.key} is not listed in EXPECTED`).toBeDefined();
      expect(declaredWidth(page.source), `${page.key}`).toBe(expected);
    }
  });

  it("wraps every early return in the page component, not just the main one", () => {
    // The /share damaged-link bug: the page had a second, earlier return for
    // an invalid link, and only the main one was wrapped, so that branch
    // rendered edge to edge.
    //
    // Getting this precise took three attempts, so the reasoning is here to
    // stop it being "simplified" back:
    //
    //   - counting returns across the whole file fails on missables/page.tsx,
    //     which defines a `Stat` helper below the page — false positive;
    //   - matching only `^  return (` misses the /share bug entirely, because
    //     that early return sits at four spaces inside an `if`;
    //   - matching `^\s*return (` fires on catalogue/page.tsx, where a
    //     `.map()` callback returns an `<li>` at ten spaces — false positive.
    //
    // Indentation is what separates them: the page's own returns are at two
    // spaces, an early return inside one `if` is at four, and a callback
    // inside JSX is deeper. Hence 2–4.
    for (const page of pages) {
      const body = defaultExportBody(page.source);
      const returns = (body.match(/^ {2,4}return \(/gm) ?? []).length;
      const containers = (body.match(/<Container[ >]/g) ?? []).length;

      expect(
        containers,
        `${page.key}: the page component has ${returns} return(s) but only ${containers} container(s), so a branch renders full-bleed`,
      ).toBeGreaterThanOrEqual(returns);
    }
  });

  it("keeps the width vocabulary to the three we defined", () => {
    for (const page of pages) {
      const width = declaredWidth(page.source);
      expect(["reading", "content", "wide"]).toContain(width);
    }
  });

  it("does not reintroduce a hardcoded page width", () => {
    // The whole point of M1 was removing max-w-3xl from the layout.
    for (const page of pages) {
      expect(page.source, `${page.key}`).not.toMatch(/max-w-3xl/);
    }
  });
});
