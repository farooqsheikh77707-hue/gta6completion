import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { getManifest, getVehicles } from "@/lib/content";
import { HTML_LANG } from "@/lib/locale";
import { PATHS, PENDING_PATHS } from "@/lib/paths";
import { faqJsonLd, webApplicationJsonLd } from "@/lib/seo";
import { absoluteUrl, siteConfig } from "@/lib/site-config";
import {
  GAME_ID,
  itemListNode,
  listId,
  pageGraphJsonLd,
  PUBLISHER_ID,
  siteGraphJsonLd,
  WEBSITE_ID,
  webPageId,
} from "@/lib/structured-data";
import { relatedStandouts, siblingVehicles } from "@/lib/vehicles";

/**
 * The entity graph holds together, and claims only what the site can back up.
 *
 * Structured data is the one part of a page that nobody ever reads. It is not
 * rendered, no scanner checks it, and a mistake in it is invisible until a
 * search engine acts on it — which is how `name: "Home"` sat in the breadcrumb
 * of every page of a Spanish site. So the rules are asserted here instead.
 */

type Node = Record<string, unknown>;

const graphOf = (doc: Record<string, unknown> | null): Node[] => {
  expect(doc, "expected a graph document").not.toBeNull();
  return (doc as Record<string, unknown>)["@graph"] as Node[];
};

const SITE = graphOf(siteGraphJsonLd());
const byType = (nodes: Node[], type: string): Node => {
  const found = nodes.find((node) => node["@type"] === type);
  expect(found, `no ${type} node`).toBeDefined();
  return found as Node;
};

describe("the site-wide nodes", () => {
  it("defines the website, its publisher and the game, once each", () => {
    expect(SITE.map((node) => node["@type"]).sort()).toEqual([
      "Organization",
      "VideoGame",
      "WebSite",
    ]);
  });

  /*
   * The rule that is easiest to get backwards, and worst when you do.
   *
   * `@id` names a node, so it has to be a URI we control. Putting a Wikipedia
   * or Wikidata URL there says "this node *is* that page", which for the
   * publisher node would claim the site is published by Wikipedia. External
   * identity belongs in `sameAs`, and nowhere else.
   */
  it("anchors every @id on our own domain", () => {
    const base = absoluteUrl(PATHS.home);
    for (const node of SITE) {
      const id = node["@id"] as string;
      expect(id, `${String(node["@type"])} has no @id`).toBeDefined();
      expect(id.startsWith(base), id).toBe(true);
    }
  });

  it("gives every node a distinct @id", () => {
    const ids = SITE.map((node) => node["@id"]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("says the site is in Spanish and about the game", () => {
    const site = byType(SITE, "WebSite");
    expect(site.inLanguage).toBe(HTML_LANG);
    expect(site.about).toEqual({ "@id": GAME_ID });
    expect(site.publisher).toEqual({ "@id": PUBLISHER_ID });
  });

  /*
   * A SearchAction naming a parameter the page does not read is a feature that
   * silently does nothing, so the template is checked against the route and
   * the parameter the search page actually destructures.
   */
  it("declares a search action the search page can answer", () => {
    const site = byType(SITE, "WebSite");
    const action = site.potentialAction as Node;
    const target = action.target as Node;
    const template = target.urlTemplate as string;

    expect(template.startsWith(absoluteUrl(PENDING_PATHS.search))).toBe(true);
    expect(template).toContain("?q={search_term_string}");
    expect(action["query-input"]).toBe("required name=search_term_string");

    const source = fs.readFileSync(
      path.join(process.cwd(), "app", "(tracker)", "search", "page.tsx"),
      "utf8",
    );
    expect(source, "the search page no longer reads ?q=").toContain("q?:");
  });
});

describe("the game entity", () => {
  const game = byType(SITE, "VideoGame");

  it("is named the way the knowledge graphs name it", () => {
    expect(game.name).toBe("Grand Theft Auto VI");
    expect(game.alternateName).toContain("GTA 6");
  });

  it("points at authoritative pages for the same game, over https", () => {
    const sameAs = game.sameAs as string[];
    expect(sameAs.length).toBeGreaterThan(0);
    for (const url of sameAs) {
      expect(url, url).toMatch(/^https:\/\//);
      // Our own domain is not somewhere else's identity for this entity.
      expect(url.startsWith(absoluteUrl(PATHS.home)), url).toBe(false);
    }
    expect(sameAs).toContain(
      "https://en.wikipedia.org/wiki/Grand_Theft_Auto_VI",
    );
  });

  /*
   * The two deliberate omissions, pinned so that neither comes back as a
   * guess. A Wikidata Q-id would be the strongest anchor here and belongs in
   * `sameAs` the moment somebody reads the real one off wikidata.org — but a
   * wrong Q-id does not fail quietly, it asserts the site is about a different
   * game. And `datePublished` is nowhere stated as a fact by this repository.
   */
  it("claims no release date and no unverified identifier", () => {
    expect(game.datePublished).toBeUndefined();
    const sameAs = (game.sameAs as string[]).join(" ");
    expect(sameAs).not.toMatch(/wikidata\.org\/wiki\/Q\d+/);
  });

  it("names only platforms the site already publishes", () => {
    // Both appear in the trophy page's Xbox/PlayStation split and in the
    // platform picker in lib/submission.ts.
    expect(game.gamePlatform).toEqual(["PlayStation 5", "Xbox Series X|S"]);
  });
});

describe("a page's own node", () => {
  const trail = [
    { name: "Cartas coleccionables", path: PATHS.cards },
    { name: "Vice City Flamingos", path: `${PATHS.cards}/vice-city-flamingos` },
  ];
  const nodes = graphOf(pageGraphJsonLd(trail, { dateModified: "2026-12-05" }));

  it("joins itself to the site and to the game by reference", () => {
    const page = byType(nodes, "WebPage");
    expect(page.isPartOf).toEqual({ "@id": WEBSITE_ID });
    expect(page.about).toEqual({ "@id": GAME_ID });
    expect(page.inLanguage).toBe(HTML_LANG);
    expect(page.dateModified).toBe("2026-12-05");
  });

  it("hangs its @id off its own canonical URL", () => {
    const page = byType(nodes, "WebPage");
    const here = trail[trail.length - 1].path;
    expect(page["@id"]).toBe(webPageId(here));
    expect(page.url).toBe(absoluteUrl(here));
    expect(page.name).toBe(trail[trail.length - 1].name);
  });

  it("links the breadcrumb to the page rather than leaving it loose", () => {
    const page = byType(nodes, "WebPage");
    const crumbs = byType(nodes, "BreadcrumbList");
    expect(page.breadcrumb).toEqual({ "@id": crumbs["@id"] });
  });

  /*
   * The bug this file was written for. The first crumb was the literal
   * "Home" — English, on all 774 pages of a Spanish site, inside the one piece
   * of markup whose purpose is to supply text a search engine may print.
   */
  it("starts the breadcrumb in Spanish", () => {
    const crumbs = byType(nodes, "BreadcrumbList");
    const items = crumbs.itemListElement as Node[];
    expect(items[0].name).toBe("Inicio");
    expect(items[0].name).not.toBe("Home");
    expect(items[0].item).toBe(absoluteUrl(PATHS.home));
  });

  it("numbers the crumbs from one, in order, with absolute URLs", () => {
    const items = byType(nodes, "BreadcrumbList").itemListElement as Node[];
    expect(items).toHaveLength(trail.length + 1);
    items.forEach((item, index) => {
      expect(item.position).toBe(index + 1);
      expect(item.item as string).toMatch(/^https?:\/\//);
    });
  });

  it("gives the home page no breadcrumb, because it would list only itself", () => {
    const home = graphOf(
      pageGraphJsonLd([{ name: "Inicio", path: PATHS.home }]),
    );
    expect(home.map((node) => node["@type"])).toEqual(["WebPage"]);
    expect(byType(home, "WebPage").breadcrumb).toBeUndefined();
  });

  it("returns nothing at all for an empty trail", () => {
    expect(pageGraphJsonLd([])).toBeNull();
  });
});

describe("a page's list", () => {
  it("resolves each entry to an absolute URL when one is given", () => {
    const node = itemListNode(listId(PATHS.cards), "Sets", [
      { name: "Flamencos", url: `${PATHS.cards}/flamencos` },
      { name: "Sin página" },
    ]) as Node;

    const items = node.itemListElement as Node[];
    expect(node.numberOfItems).toBe(2);
    expect(items[0].item).toBe(absoluteUrl(`${PATHS.cards}/flamencos`));
    // Name-only entries stay name-only rather than pointing at nothing.
    expect(items[1].item).toBeUndefined();
    expect(items[1].name).toBe("Sin página");
  });

  it("is dropped rather than emitted empty", () => {
    expect(itemListNode(listId(PATHS.cards), "Sets", [])).toBeNull();
    // And a null list does not leave a dangling mainEntity reference.
    const nodes = graphOf(
      pageGraphJsonLd([{ name: "Cartas", path: PATHS.cards }], {
        mainEntity: [itemListNode(listId(PATHS.cards), "Sets", [])],
      }),
    );
    expect(byType(nodes, "WebPage").mainEntity).toBeUndefined();
    expect(nodes.some((node) => node["@type"] === "ItemList")).toBe(false);
  });

  it("is referenced by the page it belongs to", () => {
    const list = itemListNode(listId(PATHS.cards), "Sets", [
      { name: "Flamencos", url: `${PATHS.cards}/flamencos` },
    ]);
    const nodes = graphOf(
      pageGraphJsonLd([{ name: "Cartas", path: PATHS.cards }], {
        mainEntity: [list],
      }),
    );
    expect(byType(nodes, "WebPage").mainEntity).toEqual([
      { "@id": listId(PATHS.cards) },
    ]);
  });
});

describe("the tracker and the FAQs", () => {
  it("ties the application to the site, the game and the home page", () => {
    const app = webApplicationJsonLd("Una descripción.");
    expect(app.isPartOf).toEqual({ "@id": WEBSITE_ID });
    expect(app.about).toEqual({ "@id": GAME_ID });
    expect(app.mainEntityOfPage).toEqual({ "@id": webPageId(PATHS.home) });
    expect(app.inLanguage).toBe(HTML_LANG);
    expect(app.name).toContain(siteConfig.brand);
  });

  /*
   * FAQ rich results stopped appearing in Google Search on 7 May 2026, so this
   * markup earns no result any more. It stays because the type is still parsed
   * as a description of the page, and because an answer engine quoting the
   * site reads exactly this shape. What it must carry is the language, since
   * the questions and answers are the whole payload.
   */
  it("says what language the answers are in", () => {
    const faq = faqJsonLd([{ q: "¿Cuántos trofeos hay?", a: "Cincuenta y cinco." }]);
    expect(faq.inLanguage).toBe(HTML_LANG);
    expect(faq.mainEntity).toHaveLength(1);
  });

  /*
   * The FAQ was the last island in the graph: 615 pages each carried one and
   * none of them said which page it was the FAQ for.
   *
   * Its `@id` has its own fragment rather than reusing the page's, which the
   * second assertion pins. One node answering to both `#webpage` and `#faq`
   * would be a single entity typed as a WebPage and an FAQPage at once — and
   * these are database pages that happen to answer questions, not FAQs.
   */
  it("ties the FAQ to the page that carries it", () => {
    const faq = faqJsonLd(
      [{ q: "¿Cuántos trofeos hay?", a: "Cincuenta y cinco." }],
      PATHS.trophies,
    );
    expect(faq["@id"]).toBe(`${absoluteUrl(PATHS.trophies)}#faq`);
    expect(faq.isPartOf).toEqual({ "@id": webPageId(PATHS.trophies) });
    expect(faq["@id"]).not.toBe(webPageId(PATHS.trophies));
  });

  /*
   * And a tripwire, because the join lives at the call sites.
   *
   * `Faq` cannot find its own route — a server component is not told the URL
   * it is rendering under — so each page passes its own path. That makes the
   * attachment something a new page can forget, and forgetting it produces
   * valid markup with no symptom. So the rule is asserted over the source: if
   * a page renders an FAQ, it says where.
   */
  it("passes a path at every FAQ call site", () => {
    const pages = fs
      .readdirSync(path.join(process.cwd(), "app"), {
        recursive: true,
        encoding: "utf8",
      })
      .filter((entry) => entry.endsWith("page.tsx"));

    const unattached: string[] = [];
    for (const page of pages) {
      const source = fs.readFileSync(path.join("app", page), "utf8");
      for (const call of source.matchAll(/<Faq\b([\s\S]*?)\/>/g)) {
        if (!/\bpath=\{/.test(call[1])) unattached.push(page);
      }
    }

    expect(
      unattached,
      `FAQ markup with nothing saying which page it belongs to: ${unattached.join(", ")}`,
    ).toEqual([]);
  });

  /*
   * The same tripwire one level up: an indexable page is on the graph.
   *
   * `/overlay-setup` was the page that proved this was needed. It was the only
   * route that never had a breadcrumb, so when every breadcrumb call site
   * moved onto `pageGraphJsonLd` there was nothing there to convert, and it
   * came out of the migration as the one real page a crawler would read as
   * unrelated to the site that served it. Nothing failed; it took an audit of
   * the built HTML to notice.
   *
   * The two exemptions are both noindex by their own choice: a search results
   * page and the share-link landing page. A WebPage node describing a page
   * that asks not to be indexed is markup for nobody.
   */
  it("puts every indexable page on the graph", () => {
    const noindex = ["(tracker)/search/page.tsx", "share/page.tsx"];

    const missing = fs
      .readdirSync(path.join(process.cwd(), "app"), {
        recursive: true,
        encoding: "utf8",
      })
      .filter((entry) => entry.endsWith("page.tsx"))
      .map((entry) => entry.split(path.sep).join("/"))
      .filter((entry) => !noindex.includes(entry))
      .filter(
        (entry) =>
          !fs
            .readFileSync(path.join("app", entry), "utf8")
            .includes("pageGraphJsonLd"),
      );

    expect(
      missing,
      `pages a crawler reads as unrelated to this site: ${missing.join(", ")}`,
    ).toEqual([]);
  });
});

describe("related links reach the whole tail", () => {
  const data = getVehicles();

  /*
   * The link audit that prompted this: eight standout pages had exactly one
   * inbound link in the built site — their own listing — because every
   * related-vehicle block read its candidate group from the top, so the first
   * six of each area collected everything and the rest collected nothing.
   *
   * Asserted over the real content rather than a fixture, because the property
   * that matters is about the actual 281.
   */
  it("makes every standout somebody's related vehicle", () => {
    const linked = new Set<string>();
    for (const entry of data.standout) {
      for (const other of relatedStandouts(data, entry)) {
        linked.add(other.slug);
      }
    }

    const missed = data.standout
      .map((entry) => entry.slug)
      .filter((slug) => !linked.has(slug));

    expect(
      missed,
      `${missed.length} standouts are reachable only from the listing`,
    ).toEqual([]);
  });

  it("never lists a vehicle as related to itself", () => {
    for (const entry of data.standout.slice(0, 40)) {
      expect(
        relatedStandouts(data, entry).map((other) => other.slug),
      ).not.toContain(entry.slug);
    }
    for (const vehicle of data.base.slice(0, 40)) {
      expect(
        siblingVehicles(data, vehicle).map((other) => other.slug),
      ).not.toContain(vehicle.slug);
    }
  });

  it("makes every base model with classmates somebody's sibling", () => {
    const linked = new Set<string>();
    for (const vehicle of data.base) {
      for (const other of siblingVehicles(data, vehicle)) {
        linked.add(other.slug);
      }
    }

    // A vehicle alone in its class has no sibling to be linked by, which is a
    // fact about the data and not a gap in the linking.
    const sizes = new Map<string, number>();
    for (const vehicle of data.base) {
      const key = `${vehicle.tab}/${vehicle.gameClass ?? ""}`;
      sizes.set(key, (sizes.get(key) ?? 0) + 1);
    }

    const missed = data.base.filter((vehicle) => {
      const key = `${vehicle.tab}/${vehicle.gameClass ?? ""}`;
      return (sizes.get(key) ?? 0) > 1 && !linked.has(vehicle.slug);
    });

    expect(
      missed.map((vehicle) => vehicle.slug),
      `${missed.length} vehicles have classmates but no inbound sibling link`,
    ).toEqual([]);
  });
});

describe("freshness comes from the content, not from a literal", () => {
  it("uses the manifest date the sitemap also uses", () => {
    const manifest = getManifest();
    const nodes = graphOf(
      pageGraphJsonLd([{ name: "Cartas", path: PATHS.cards }], {
        dateModified: manifest.updatedAt,
      }),
    );
    expect(byType(nodes, "WebPage").dateModified).toBe(manifest.updatedAt);
    expect(manifest.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
