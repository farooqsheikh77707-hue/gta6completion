import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import { isSpoilerHidden, itemLabel } from "../lib/item-label";
import { missionName } from "../lib/mission-names";
import { productionContent } from "./helpers";

/**
 * The walkthrough index does not leak a spoiler-flagged mission name.
 *
 * It used to. The index rendered `mission.name` straight out of the content
 * bundle on a page whose own description promises "spoiler-free names until
 * you reveal them", so eleven flagged missions — most of Chapter 5 among
 * them — were printed in full to anyone who scrolled. Nobody noticed because
 * the tracker lower down the same page hides them correctly, so the page
 * looked like it was handling spoilers.
 *
 * The fix was to make the index use `itemLabel`, the same function the
 * checklist uses. These tests pin the two things that would undo it: a
 * component that stops consulting the shared function, and the assumption
 * that there is nothing to hide in the first place.
 */

const bundle = parseContentBundle(productionContent());
const chapters = bundle.missions;
const missions = chapters.flatMap((chapter) =>
  chapter.items.map((mission) => ({ mission, chapter })),
);

describe("walkthrough index spoilers", () => {
  it("has spoiler-flagged missions to protect", () => {
    // If this ever reached zero the rest of the suite would pass trivially.
    const flagged = missions.filter(({ mission }) => mission.spoiler);
    expect(flagged.length).toBeGreaterThan(0);
  });

  it("hides every flagged name while spoiler mode is on and it is unticked", () => {
    for (const { mission, chapter } of missions) {
      if (!mission.spoiler) continue;

      const label = itemLabel(mission, chapter.name, chapter.kind, true, false);

      expect(
        label,
        `${mission.name} is printed in full with spoiler mode on`,
      ).not.toBe(mission.name);
      expect(isSpoilerHidden(mission.spoiler, true, false)).toBe(true);
    }
  });

  it("shows the name once the mission is ticked off", () => {
    // Ticking it means you have played it, so there is nothing left to spoil.
    for (const { mission, chapter } of missions) {
      if (!mission.spoiler) continue;
      expect(itemLabel(mission, chapter.name, chapter.kind, true, true)).toBe(
        missionName(mission),
      );
    }
  });

  /*
   * The hint is a one-line summary of the mission. Showing it beside a
   * hidden name describes the thing we just refused to name, which is the
   * same leak wearing a disguise — and the hints are good, so it would be a
   * thorough one.
   */
  it("hides the summary alongside the name", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "components", "WalkthroughIndex.tsx"),
      "utf8",
    );
    expect(source).toMatch(/!hidden && mission\.hint/);
  });

  it("uses the shared label function rather than its own rule", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "components", "WalkthroughIndex.tsx"),
      "utf8",
    );
    expect(source).toMatch(/itemLabel\(/);
    // A bare `mission.name` in the markup would be the old bug returning.
    expect(source).not.toMatch(/>\s*\{mission\.name\}\s*</);
  });
});

describe("walkthrough index content", () => {
  it("surfaces the one-line summary we already wrote", () => {
    const withHint = missions.filter(({ mission }) => mission.hint);
    // These were written for exactly this use and were only being shown in
    // the checklist below.
    expect(withHint.length).toBeGreaterThan(90);
  });

  it("numbers missions across the story rather than per chapter", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "components", "WalkthroughIndex.tsx"),
      "utf8",
    );
    // A counter declared outside the chapter loop is what makes it continuous.
    expect(source).toMatch(/let position = 0;[\s\S]*chapters\.map/);
  });
});
