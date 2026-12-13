import { describe, expect, it } from "vitest";

import {
  buildOverlayPath,
  OVERLAY_PANELS,
  OVERLAY_THEMES,
  overlayRows,
  parsePanels,
  parseSize,
  parseTheme,
  renderOverlayHtml,
  SIZE_SCALE,
  THEME_COLORS,
} from "../lib/overlay";

const COUNTS = {
  requirementsMet: 12,
  requirementsTotal: 35,
  itemsDone: 40,
  itemsTotal: 91,
  trophiesEarned: 7,
  trophiesTotal: 55,
};

/**
 * The overlay is loaded by OBS from a URL with no interaction, so every
 * parameter comes from an untrusted string and nothing may throw or render
 * blank. These tests pin the defaults that make that true.
 */

describe("overlay themes", () => {
  it("default to transparent, which is what a browser source wants", () => {
    // A solid background would show as a box over the stream.
    expect(parseTheme(null)).toBe("transparent");
    expect(parseTheme(undefined)).toBe("transparent");
    expect(parseTheme("")).toBe("transparent");
    expect(parseTheme("nonsense")).toBe("transparent");
  });

  it("accept each supported theme", () => {
    for (const theme of OVERLAY_THEMES) {
      expect(parseTheme(theme)).toBe(theme);
    }
  });

  it("give every theme a full colour set", () => {
    for (const theme of OVERLAY_THEMES) {
      const colors = THEME_COLORS[theme];
      for (const value of Object.values(colors)) {
        expect(value.trim()).toBeTruthy();
      }
    }
  });

  it("keep the transparent theme's panel partly opaque", () => {
    // White text over bright gameplay is unreadable with nothing behind it.
    expect(THEME_COLORS.transparent.bg).toBe("transparent");
    expect(THEME_COLORS.transparent.panel).not.toBe("transparent");
  });
});

describe("overlay size", () => {
  it("defaults to medium and rejects anything else", () => {
    expect(parseSize(null)).toBe("m");
    expect(parseSize("xl")).toBe("m");
    expect(parseSize("s")).toBe("s");
    expect(parseSize("l")).toBe("l");
  });

  it("scales up from small to large", () => {
    expect(SIZE_SCALE.s).toBeLessThan(SIZE_SCALE.m);
    expect(SIZE_SCALE.m).toBeLessThan(SIZE_SCALE.l);
    expect(SIZE_SCALE.m).toBe(1);
  });
});

describe("overlay panels", () => {
  it("default to the two numbers that work without an account", () => {
    expect(parsePanels(null)).toEqual(["requirements", "items"]);
    expect(parsePanels("")).toEqual(["requirements", "items"]);
  });

  it("parse a comma-separated list, keeping the given order", () => {
    expect(parsePanels("trophies,requirements")).toEqual([
      "trophies",
      "requirements",
    ]);
  });

  it("drop unknown panels rather than failing", () => {
    // A bad URL in OBS should still render something useful.
    expect(parsePanels("items,nonsense")).toEqual(["items"]);
    expect(parsePanels("nonsense")).toEqual(["requirements", "items"]);
  });

  it("tolerate whitespace", () => {
    expect(parsePanels(" items , trophies ")).toEqual(["items", "trophies"]);
  });

  it("accept every supported panel", () => {
    expect(parsePanels(OVERLAY_PANELS.join(","))).toEqual([
      ...OVERLAY_PANELS,
    ]);
  });
});

describe("building an overlay URL", () => {
  it("carries the share payload and version", () => {
    const path = buildOverlayPath("ABC123", 1);
    const params = new URL(path, "https://example.com").searchParams;

    expect(params.get("p")).toBe("ABC123");
    expect(params.get("v")).toBe("1");
  });

  it("includes only the options that were set", () => {
    const bare = new URL(
      buildOverlayPath("ABC", 1),
      "https://example.com",
    ).searchParams;

    expect(bare.get("theme")).toBeNull();
    expect(bare.get("size")).toBeNull();
    expect(bare.get("show")).toBeNull();
  });

  it("round-trips the options it was given", () => {
    const params = new URL(
      buildOverlayPath("ABC", 1, {
        theme: "dark",
        size: "l",
        panels: ["trophies"],
      }),
      "https://example.com",
    ).searchParams;

    expect(parseTheme(params.get("theme"))).toBe("dark");
    expect(parseSize(params.get("size"))).toBe("l");
    expect(parsePanels(params.get("show"))).toEqual(["trophies"]);
  });

  it("escapes a payload rather than breaking the URL", () => {
    const params = new URL(
      buildOverlayPath("a&b=c", 1),
      "https://example.com",
    ).searchParams;

    expect(params.get("p")).toBe("a&b=c");
    expect(params.get("b")).toBeNull();
  });

  it("points at /overlay, which is noindex and outside the tracker", () => {
    expect(buildOverlayPath("ABC", 1).startsWith("/overlay?")).toBe(true);
  });
});

describe("overlay rows", () => {
  it("render the requested panels in the requested order", () => {
    const rows = overlayRows(["trophies", "requirements"], COUNTS);

    expect(rows.map((row) => row.label)).toEqual([
      "Trofeos",
      "100% oficial",
    ]);
    expect(rows[0].value).toBe("7/55");
    expect(rows[1].value).toBe("12/35");
  });

  it("keeps the three systems as three separate rows", () => {
    const rows = overlayRows([...OVERLAY_PANELS], COUNTS);

    // Never one blended number: the whole point of the three systems.
    expect(rows).toHaveLength(3);
    expect(new Set(rows.map((row) => row.value)).size).toBe(3);
    for (const row of rows) {
      expect(row.value).toMatch(/^\d+\/\d+$/);
    }
  });
});

describe("the overlay document", () => {
  const html = renderOverlayHtml({
    rows: overlayRows(["requirements", "trophies"], COUNTS),
    theme: "transparent",
    size: "m",
    decoded: true,
  });

  it("is a complete standalone document", () => {
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("<html lang=\"es\">");
    expect(html).toContain("charset=\"utf-8\"");
  });

  it("ships no framework JavaScript, so OBS costs the streamer nothing", () => {
    expect(html).not.toContain("<script");
  });

  it("carries none of the site chrome", () => {
    // A page would inherit the nav and footer and composite them over
    // someone's gameplay. This is why the overlay is a route handler.
    expect(html).not.toContain("Secciones");
    expect(html).not.toContain("Herramienta no oficial");
  });

  it("is noindex in the document itself, not only in a header", () => {
    expect(html).toContain('name="robots" content="noindex, nofollow"');
  });

  it("shows the numbers it was given", () => {
    expect(html).toContain("12/35");
    expect(html).toContain("7/55");
    expect(html).toContain("100% oficial");
  });

  it("says so plainly when the link carried no progress", () => {
    const empty = renderOverlayHtml({
      rows: [],
      theme: "dark",
      size: "m",
      decoded: false,
    });

    expect(empty).toContain("Este enlace de overlay no lleva ningún progreso");
    expect(empty).not.toContain("0/35");
  });

  it("scales every dimension with the size option", () => {
    const small = renderOverlayHtml({
      rows: [],
      theme: "dark",
      size: "s",
      decoded: false,
    });
    const large = renderOverlayHtml({
      rows: [],
      theme: "dark",
      size: "l",
      decoded: false,
    });

    expect(small).not.toBe(large);
    expect(small).toContain("22.5px");
    expect(large).toContain("42.0px");
  });

  it("escapes row text rather than letting it break the document", () => {
    const injected = renderOverlayHtml({
      rows: [{ label: '</style><script>x()</script>', value: "1/2", sub: "a&b" }],
      theme: "dark",
      size: "m",
      decoded: true,
    });

    expect(injected).not.toContain("<script>x()");
    expect(injected).toContain("&lt;/style&gt;");
    expect(injected).toContain("a&amp;b");
  });

  it("stays small enough to be cheap for a browser source", () => {
    expect(html.length).toBeLessThan(4000);
  });
});
