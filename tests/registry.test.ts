import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import {
  checkRegistryAgainstSnapshot,
  composeRegistry,
  findDuplicateRegistryIds,
  findIdsMissingFromRegistry,
  ITEM_REGISTRY,
} from "../lib/item-registry";

import { fixtureContent, productionContent } from "./helpers";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function snapshotIds(): string[] {
  const parsed = JSON.parse(
    fs.readFileSync(path.join(ROOT, "lib", "registry-snapshot.json"), "utf8"),
  ) as { ids: string[] };
  return parsed.ids;
}

describe("the committed snapshot", () => {
  it("is still a prefix of the registry: nothing removed, nothing reordered", () => {
    const check = checkRegistryAgainstSnapshot(ITEM_REGISTRY, snapshotIds());

    expect(check.errors).toEqual([]);
    expect(check.ok).toBe(true);
  });

  it("has no duplicate ids", () => {
    expect(findDuplicateRegistryIds(ITEM_REGISTRY)).toEqual([]);
  });
});

describe("content ids are all registered", () => {
  it("holds for the production content files", () => {
    const bundle = parseContentBundle(productionContent());

    expect(findIdsMissingFromRegistry(bundle.allItemIds, ITEM_REGISTRY)).toEqual(
      [],
    );
  });

  it("includes removed items, which stay in the registry as tombstones", () => {
    const registry = ["a", "b", "gone"];

    expect(findIdsMissingFromRegistry(["a", "gone"], registry)).toEqual([]);
  });

  it("names the ids that were never appended", () => {
    expect(findIdsMissingFromRegistry(["a", "b"], ["a"])).toEqual(["b"]);
  });
});

describe("append-only enforcement", () => {
  it("accepts an append to the end", () => {
    const check = checkRegistryAgainstSnapshot(["a", "b", "c"], ["a", "b"]);

    expect(check.ok).toBe(true);
  });

  it("rejects a shrunken registry", () => {
    const check = checkRegistryAgainstSnapshot(["a"], ["a", "b"]);

    expect(check.ok).toBe(false);
    expect(check.errors.join(" ")).toMatch(/shrank/);
  });

  it("rejects a reorder, because share links decode by position", () => {
    const check = checkRegistryAgainstSnapshot(["b", "a"], ["a", "b"]);

    expect(check.ok).toBe(false);
    expect(check.errors.join(" ")).toMatch(/reordered at index 0/);
  });

  it("rejects an id inserted in the middle", () => {
    const check = checkRegistryAgainstSnapshot(["a", "new", "b"], ["a", "b"]);

    expect(check.ok).toBe(false);
    expect(check.errors.join(" ")).toMatch(/reordered at index 1/);
  });

  it("rejects a duplicate id", () => {
    const check = checkRegistryAgainstSnapshot(["a", "a"], ["a"]);

    expect(check.ok).toBe(false);
    expect(check.errors.join(" ")).toMatch(/duplicate/);
  });
});

describe("composeRegistry (dev fixtures)", () => {
  it("appends fixture ids after the real ones without reordering", () => {
    const base = ["real-1", "real-2"];
    const composed = composeRegistry(base, ["fx-1", "real-1", "fx-2"]);

    expect(composed).toEqual(["real-1", "real-2", "fx-1", "fx-2"]);
    expect(composed.slice(0, base.length)).toEqual(base);
  });

  it("keeps the real registry itself untouched", () => {
    const before = [...ITEM_REGISTRY];
    const bundle = parseContentBundle(fixtureContent());

    composeRegistry(ITEM_REGISTRY, bundle.allItemIds);

    expect([...ITEM_REGISTRY]).toEqual(before);
  });
});
