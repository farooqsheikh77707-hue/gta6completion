import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { BOTTOM_NAV } from "../components/BottomNav";
import { NAV_SECTIONS, activeSectionId } from "../lib/nav";

/**
 * The mobile bottom bar points at pages that exist, and lights the right tab.
 *
 * Both halves can rot independently. A route gets renamed and the bar sends
 * a phone to a 404; or a section id is mistyped and the tab silently never
 * highlights, which nobody notices because nothing breaks.
 */

/** Every static route the app directory actually defines. */
function routes(): Set<string> {
  const found = new Set<string>(["/"]);
  const root = path.join(process.cwd(), "app");

  const walk = (dir: string, segments: string[]) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        // Route groups like (tracker) do not appear in the URL.
        const isGroup = entry.name.startsWith("(") && entry.name.endsWith(")");
        walk(
          path.join(dir, entry.name),
          isGroup ? segments : [...segments, entry.name],
        );
      } else if (entry.name === "page.tsx") {
        found.add(`/${segments.join("/")}` || "/");
      }
    }
  };

  walk(root, []);
  return found;
}

const ROUTES = routes();

describe("mobile bottom navigation", () => {
  it("has between three and five destinations", () => {
    // Fewer is not navigation; more does not fit a phone with labels on.
    expect(BOTTOM_NAV.length).toBeGreaterThanOrEqual(3);
    expect(BOTTOM_NAV.length).toBeLessThanOrEqual(5);
  });

  it("points only at routes that exist", () => {
    for (const destination of BOTTOM_NAV) {
      expect(
        ROUTES.has(destination.href),
        `${destination.label} -> ${destination.href} is not a route`,
      ).toBe(true);
    }
  });

  it("names a section that the nav model knows about", () => {
    const ids = new Set(NAV_SECTIONS.map((section) => section.id));
    for (const destination of BOTTOM_NAV) {
      if (destination.section === "search") continue; // matched on path
      expect(
        ids.has(destination.section),
        `${destination.label} claims section "${destination.section}"`,
      ).toBe(true);
    }
  });

  it("lights its own tab when you are on that page", () => {
    for (const destination of BOTTOM_NAV) {
      if (destination.section === "search") continue;
      expect(
        activeSectionId(destination.href),
        `${destination.href} should resolve to section "${destination.section}"`,
      ).toBe(destination.section);
    }
  });

  it("has no duplicate destinations", () => {
    const hrefs = BOTTOM_NAV.map((d) => d.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  /*
   * A fixed bar covers the bottom of every page, so the body has to reserve
   * that height. Without it the last row of a checklist sits underneath the
   * navigation and cannot be tapped — which is the failure the bar exists to
   * prevent, reintroduced by the bar itself.
   */
  it("has the page padding that keeps it from covering content", () => {
    const css = fs.readFileSync(
      path.join(process.cwd(), "app", "globals.css"),
      "utf8",
    );
    expect(css).toMatch(/padding-bottom:\s*calc\([^)]*safe-area-inset-bottom/);
    expect(css).toMatch(/@media \(max-width: 767px\)/);
  });
});
