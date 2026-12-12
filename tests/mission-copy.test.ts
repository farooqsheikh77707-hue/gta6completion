import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  collectMissionProse,
  copyKey,
  localiseMissionsFile,
  missionCopyKeys,
  translateChapterName,
  translateMissionProse,
} from "../lib/mission-copy";

const root = path.resolve(__dirname, "..");
const missions: unknown = JSON.parse(
  fs.readFileSync(path.join(root, "content", "missions.json"), "utf8"),
);
const prose = collectMissionProse(missions);

describe("Spanish mission prose", () => {
  it("has a translation for every English string the site shows", () => {
    const missing = prose.filter((text) => translateMissionProse(text) === text);
    expect(missing, "English mission prose with no Spanish in content/es/missions.json").toEqual([]);
  });

  it("keeps no translation whose English is gone", () => {
    const live = new Set(prose.map(copyKey));
    const stale = missionCopyKeys.filter((key) => !live.has(key));
    expect(stale, "keys in content/es/missions.json that match no English string").toEqual([]);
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

  it("keeps the numbers each step gives", () => {
    // Codes, prices and counts are facts. A translation must carry the same
    // figures as the English it replaces, or a reader gets a wrong code.
    const digits = (s: string) => (s.match(/\d+/g) ?? []).join(" ");
    const strip = (s: string) =>
      digits(s.replace(/(\d)[.,](?=\d{3}\b)/g, "$1"));
    const changed = prose.filter(
      (text) => strip(text) !== strip(translateMissionProse(text)),
    );
    expect(changed).toEqual([]);
  });
});

describe("localiseMissionsFile", () => {
  it("translates chapter titles but keeps the game's own chapter names", () => {
    expect(translateChapterName("Chapter 4: Vice City, Baby")).toBe(
      "Capítulo 4: Vice City, Baby",
    );
  });

  it("leaves ids, mission names and sources alone", () => {
    const out = localiseMissionsFile(missions) as {
      chapters: { id: string; items: { id: string; name: string }[] }[];
    };
    const source = missions as typeof out;
    expect(out.chapters.map((c) => c.id)).toEqual(
      source.chapters.map((c) => c.id),
    );
    expect(out.chapters.flatMap((c) => c.items.map((i) => i.name))).toEqual(
      source.chapters.flatMap((c) => c.items.map((i) => i.name)),
    );
  });

  it("does not modify the file it is given", () => {
    const before = JSON.stringify(missions);
    localiseMissionsFile(missions);
    expect(JSON.stringify(missions)).toBe(before);
  });
});
