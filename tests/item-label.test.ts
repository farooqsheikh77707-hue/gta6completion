import { describe, expect, it } from "vitest";

import {
  isSpoilerHidden,
  itemLabel,
  spoilerPlaceholder,
} from "../lib/item-label";
import { groupHref } from "../lib/routes";
import { firstParam, parseVersion } from "../lib/share-params";

describe("spoiler placeholders", () => {
  it("name the group, the kind of thing and the position", () => {
    expect(spoilerPlaceholder("Chapter 3", "chapter", 4)).toBe(
      "Chapter 3 · Misión 4",
    );
    expect(spoilerPlaceholder("Signals", "collectible", 2)).toBe(
      "Signals · Elemento 2",
    );
    expect(spoilerPlaceholder("Races", "activity", 1)).toBe(
      "Races · Actividad 1",
    );
  });
});

describe("isSpoilerHidden", () => {
  it("hides an unchecked spoiler while spoiler mode is on", () => {
    expect(isSpoilerHidden(true, true, false)).toBe(true);
  });

  it("reveals it once it is checked", () => {
    expect(isSpoilerHidden(true, true, true)).toBe(false);
  });

  it("reveals it when spoiler mode is off", () => {
    expect(isSpoilerHidden(true, false, false)).toBe(false);
  });

  it("never hides a non-spoiler item", () => {
    expect(isSpoilerHidden(false, true, false)).toBe(false);
  });
});

describe("itemLabel", () => {
  const spoilerItem = { name: "The Big One", spoiler: true, ordinal: 4 };
  const plainItem = { name: "Open Road", spoiler: false, ordinal: 2 };

  it("returns the placeholder for a hidden spoiler", () => {
    expect(itemLabel(spoilerItem, "Chapter 3", "chapter", true, false)).toBe(
      "Chapter 3 · Misión 4",
    );
  });

  it("returns the real name once checked", () => {
    expect(itemLabel(spoilerItem, "Chapter 3", "chapter", true, true)).toBe(
      "The Big One",
    );
  });

  it("returns the real name with spoiler mode off", () => {
    expect(itemLabel(spoilerItem, "Chapter 3", "chapter", false, false)).toBe(
      "The Big One",
    );
  });

  it("leaves a plain item alone", () => {
    expect(itemLabel(plainItem, "Chapter 3", "chapter", true, false)).toBe(
      "Open Road",
    );
  });
});

describe("groupHref", () => {
  it("sends chapters and activities to their single page", () => {
    expect(groupHref("chapter", null)).toBe("/misiones");
    expect(groupHref("activity", null)).toBe("/actividades");
  });

  it("sends a collectible category to its own page", () => {
    expect(groupHref("collectible", "murals")).toBe("/coleccionables/murals");
  });

  it("falls back to the hub when a category has no slug", () => {
    expect(groupHref("collectible", null)).toBe("/coleccionables");
  });
});

describe("share link parameters", () => {
  it("takes the first value when a param repeats", () => {
    expect(firstParam(["a", "b"])).toBe("a");
    expect(firstParam("a")).toBe("a");
    expect(firstParam(undefined)).toBeNull();
    expect(firstParam([])).toBeNull();
  });

  it("parses an integer version", () => {
    expect(parseVersion("1")).toBe(1);
    expect(parseVersion(["2"])).toBe(2);
  });

  it("returns null rather than NaN for junk", () => {
    expect(parseVersion("abc")).toBeNull();
    expect(parseVersion("1.5")).toBeNull();
    expect(parseVersion("")).toBeNull();
    expect(parseVersion("  ")).toBeNull();
    expect(parseVersion(undefined)).toBeNull();
    expect(parseVersion(null)).toBeNull();
  });
});
