import { describe, expect, it } from "vitest";

import {
  apiError,
  apiNotImplemented,
  apiOk,
  bboxParam,
  enumParam,
  intParam,
  listParam,
} from "../lib/api";
import { parseContentBundle, toPublicGroups } from "../lib/content-core";
import { isPubliclyVisible } from "../lib/map";

import { productionContent, trackedGroup, trackedItem } from "./helpers";

function params(query: string): URLSearchParams {
  return new URL(`https://example.com/?${query}`).searchParams;
}

async function body(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

/* -------------------------------------------------------------------------- */
/* The envelope                                                               */
/* -------------------------------------------------------------------------- */

describe("the response envelope", () => {
  const meta = { contentVersion: 7, updatedAt: "2026-11-21" };

  it("wraps data and always carries the content version", async () => {
    const payload = await body(apiOk([1, 2], { ...meta, count: 2 }));

    expect(payload.data).toEqual([1, 2]);
    expect(payload.meta).toEqual({
      contentVersion: 7,
      updatedAt: "2026-11-21",
      count: 2,
    });
  });

  it("lets a CDN cache a success", () => {
    const response = apiOk([], meta);

    expect(response.headers.get("Cache-Control")).toContain("s-maxage");
  });

  it("never lets an error be cached as though it were the answer", () => {
    const response = apiError("not-found", "nope");

    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("maps each error code to its status", () => {
    expect(apiError("bad-request", "x").status).toBe(400);
    expect(apiError("not-found", "x").status).toBe(404);
    expect(apiError("not-implemented", "x").status).toBe(501);
    expect(apiError("method-not-allowed", "x").status).toBe(405);
  });

  it("answers a specified-but-missing endpoint with 501 and a way forward", async () => {
    const response = apiNotImplemented("no database", "use the export button");
    const payload = (await body(response)) as {
      error: { code: string; message: string; instead: string };
    };

    // 501 rather than 404: a 404 reads as a bug in the caller's URL.
    expect(response.status).toBe(501);
    expect(payload.error.code).toBe("not-implemented");
    expect(payload.error.message).toBe("no database");
    expect(payload.error.instead).toBe("use the export button");
  });
});

/* -------------------------------------------------------------------------- */
/* Parameters                                                                 */
/* -------------------------------------------------------------------------- */

describe("list parameters", () => {
  it("accept both repeated and comma-separated forms", () => {
    expect(listParam(params("kind=a&kind=b"), "kind")).toEqual(["a", "b"]);
    expect(listParam(params("kind=a,b"), "kind")).toEqual(["a", "b"]);
    expect(listParam(params("kind=a, b ,"), "kind")).toEqual(["a", "b"]);
  });

  it("are empty when absent", () => {
    expect(listParam(params(""), "kind")).toEqual([]);
    expect(listParam(params("kind="), "kind")).toEqual([]);
  });
});

describe("integer parameters", () => {
  const bounds = { min: 1, max: 100, fallback: 25 };

  it("fall back when absent", () => {
    expect(intParam(params(""), "limit", bounds)).toEqual({
      ok: true,
      value: 25,
    });
  });

  it("reject anything that is not a plain whole number", () => {
    // Number() would happily take all of these.
    for (const raw of ["1e3", "1.5", "-5", "abc", "0x10", " 12 "]) {
      const result = intParam(params(`limit=${encodeURIComponent(raw)}`), "limit", bounds);
      if (raw === " 12 ") {
        // Trimmed, so this one is a valid 12.
        expect(result.ok).toBe(true);
        continue;
      }
      expect(result.ok).toBe(false);
    }
  });

  it("reject out-of-range values rather than clamping silently", () => {
    expect(intParam(params("limit=0"), "limit", bounds).ok).toBe(false);
    expect(intParam(params("limit=101"), "limit", bounds).ok).toBe(false);
    expect(intParam(params("limit=100"), "limit", bounds).ok).toBe(true);
  });
});

describe("bbox parameters", () => {
  it("are null when absent, meaning the whole map", () => {
    expect(bboxParam(params(""))).toEqual({ ok: true, value: null });
  });

  it("parse four normalised numbers", () => {
    expect(bboxParam(params("bbox=0,0,0.5,0.5"))).toEqual({
      ok: true,
      value: { minX: 0, minY: 0, maxX: 0.5, maxY: 0.5 },
    });
  });

  it("reject coordinates outside 0-1, because these are not geographic", () => {
    const result = bboxParam(params("bbox=-80,25,-79,26"));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("normalised");
  });

  it("reject the wrong shape, non-numbers and inverted bounds", () => {
    expect(bboxParam(params("bbox=0,0,1")).ok).toBe(false);
    expect(bboxParam(params("bbox=a,b,c,d")).ok).toBe(false);
    expect(bboxParam(params("bbox=0.6,0,0.5,1")).ok).toBe(false);
    expect(bboxParam(params("bbox=0,0.5,1,0.5")).ok).toBe(false);
  });
});

describe("enum parameters", () => {
  it("accept known values and report unknown ones", () => {
    expect(enumParam(["a"], ["a", "b"] as const, "kind")).toEqual({
      ok: true,
      value: ["a"],
    });

    const result = enumParam(["z"], ["a", "b"] as const, "kind");
    expect(result.ok).toBe(false);
    // A typo must be an error, not a silently empty result.
    if (!result.ok) {
      expect(result.message).toContain("z");
      expect(result.message).toContain("a, b");
    }
  });
});

/* -------------------------------------------------------------------------- */
/* The location rule                                                          */
/* -------------------------------------------------------------------------- */

describe("public group projection", () => {
  function withLocation(accuracy: string) {
    const item = trackedItem("i-1");
    return trackedGroup("g-1", [
      {
        ...item,
        locations: [
          {
            x: 0.5,
            y: 0.5,
            accuracy: accuracy as never,
            radius: null,
            regionId: null,
            sourceId: null,
            note: null,
          },
        ],
      },
    ]);
  }

  it("keeps locations the map would show", () => {
    for (const accuracy of ["exact", "high", "approximate"]) {
      const [group] = toPublicGroups([withLocation(accuracy)]);
      expect(group.items[0].locations).toHaveLength(1);
    }
  });

  it("strips locations the map would not show", () => {
    for (const accuracy of ["unknown", "disputed"]) {
      const [group] = toPublicGroups([withLocation(accuracy)]);
      // These must never reach a page's HTML payload or an API response.
      expect(group.items[0].locations).toHaveLength(0);
    }
  });

  it("leaves an item with no locations untouched", () => {
    const group = trackedGroup("g-1", [trackedItem("i-1")]);
    const [projected] = toPublicGroups([group]);

    expect(projected.items[0]).toBe(group.items[0]);
  });

  it("agrees with the map's own visibility rule", () => {
    for (const accuracy of [
      "exact",
      "high",
      "approximate",
      "unknown",
      "disputed",
    ] as const) {
      const [group] = toPublicGroups([withLocation(accuracy)]);
      expect(group.items[0].locations.length > 0).toBe(
        isPubliclyVisible(accuracy),
      );
    }
  });

  it("leaves nothing hidden in the published content", () => {
    const bundle = parseContentBundle(productionContent());

    for (const group of toPublicGroups(bundle.allGroups)) {
      for (const item of group.items) {
        for (const location of item.locations) {
          expect(isPubliclyVisible(location.accuracy)).toBe(true);
        }
      }
    }
  });
});
