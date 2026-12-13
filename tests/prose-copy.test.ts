import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { copyKey } from "../lib/mission-copy";
import { displayName, nameCopyKeys } from "../lib/display-name";
import {
  collectProse,
  localiseProseFile,
  proseCopyKeys,
  translateProse,
} from "../lib/prose-copy";

const root = path.resolve(__dirname, "..");
const FILES = [
  "collectibles",
  "activities",
  "catalogue",
  "trophies",
  "requirements",
  "regions",
  "changelog",
] as const;

const raw = Object.fromEntries(
  FILES.map((name) => [
    name,
    JSON.parse(
      fs.readFileSync(path.join(root, "content", `${name}.json`), "utf8"),
    ) as unknown,
  ]),
);
const prose = [...new Set(FILES.flatMap((name) => collectProse(raw[name])))];

describe("Spanish prose for the hand-written content files", () => {
  it("has a translation for every English string the site shows", () => {
    const missing = prose.filter((text) => translateProse(text) === text);
    expect(missing, "English prose with no Spanish in content/es/prose.json").toEqual([]);
  });

  it("keeps no translation whose English is gone", () => {
    const live = new Set(prose.map(copyKey));
    const stale = proseCopyKeys.filter((key) => !live.has(key));
    expect(stale, "keys in content/es/prose.json that match no English string").toEqual([]);
  });

  it("never maps two English strings to one key", () => {
    const byKey = new Map<string, string>();
    for (const text of prose) {
      const key = copyKey(text);
      const earlier = byKey.get(key);
      if (earlier !== undefined) expect(earlier).toBe(text);
      byKey.set(key, text);
    }
  });

  it("keeps the numbers each string gives", () => {
    // Sorted, because Spanish can put the same figures in another order
    // ("15 of the 18 ... for 100%" reads "Para el 100% ... 15 de las 18").
    const digits = (s: string) => (s.match(/\d+/g) ?? []).sort().join(" ");
    const strip = (s: string) =>
      digits(s.replace(/(\d)[.,](?=\d{3}\b)/g, "$1"));
    const changed = prose.filter(
      (text) => strip(text) !== strip(translateProse(text)),
    );
    expect(changed).toEqual([]);
  });

  it("leaves ids, names and totals exactly as they were", () => {
    const strip = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(strip);
      if (value && typeof value === "object") {
        return Object.fromEntries(
          Object.entries(value).map(([k, v]) => [
            k,
            typeof v === "string" ? (["id", "name", "total"].includes(k) ? v : "") : strip(v),
          ]),
        );
      }
      return typeof value === "string" ? "" : value;
    };
    for (const name of FILES) {
      expect(strip(localiseProseFile(raw[name]))).toEqual(strip(raw[name]));
    }
  });

  it("does not translate a field that is already Spanish", () => {
    const record = { items: [{ blurb: "Ya en español", blurbEn: "Already in Spanish" }] };
    expect(localiseProseFile({ groups: [record] })).toEqual({ groups: [record] });
  });
});

describe("displayName", () => {
  it("translates generic category names and keeps in-game names", () => {
    expect(displayName("Vehicles")).toBe("Vehículos");
    expect(displayName("Jack of Hearts Dancers")).toBe("Jack of Hearts Dancers");
    expect(displayName("Strangers & Freaks")).toBe("Strangers & Freaks");
  });

  it("has an entry only for names that exist in the content", () => {
    const names = new Set<string>();
    const visit = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === "object") {
        for (const [k, v] of Object.entries(value)) {
          if (k === "name" && typeof v === "string") names.add(v);
          else visit(v);
        }
      }
    };
    FILES.forEach((name) => visit(raw[name]));
    const vehicles = JSON.parse(
      fs.readFileSync(path.join(root, "content", "vehicles.json"), "utf8"),
    ) as unknown;
    visit(vehicles);
    const unused = nameCopyKeys.filter((name) => !names.has(name));
    expect(unused).toEqual([]);
  });
});
