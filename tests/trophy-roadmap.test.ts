import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import { evaluateRequirements } from "../lib/requirements";
import type { Trophy } from "../lib/trophies";
import {
  DEMAND_LABEL,
  FULL_COMPLETION_TROPHY,
  genuinelyMissable,
  platinumRoadmap,
  roadmapStep,
  trophyDemand,
  trophyRisk,
  trophySourceIds,
  trophyTarget,
} from "../lib/trophy-roadmap";
import type { RoadmapContent, RoadmapProgress } from "../lib/trophy-roadmap";

import { fill, ui } from "../lib/ui";
import { productionContent } from "./helpers";

const COPY = ui.trophies.roadmap;

const bundle = parseContentBundle(productionContent());
const live = bundle.trophies.filter((trophy) => trophy.status === "active");

const content: RoadmapContent = {
  chapters: bundle.missions,
  requirementGroups: bundle.requirementGroups,
  allGroups: bundle.allGroups,
};

const emptyProgress = (over: Partial<RoadmapProgress> = {}): RoadmapProgress => {
  const summary = evaluateRequirements(bundle.requirementGroups, {
    checked: new Set(),
    counts: {},
    storyComplete: false,
  });
  return {
    checked: new Set(),
    counts: {},
    storyComplete: false,
    requirementsMet: summary.met,
    requirementsTotal: summary.total,
    ...over,
  };
};

const byId = (id: string): Trophy => {
  const found = live.find((trophy) => trophy.id === id);
  if (!found) throw new Error(`no trophy ${id}`);
  return found;
};

const targetOf = (id: string) => trophyTarget(byId(id), content);

describe("what each trophy resolves to", () => {
  it("resolves every trophy, and follows 26 of the 55", () => {
    const kinds = live.map((trophy) => trophyTarget(trophy, content).kind);
    expect(kinds).toHaveLength(55);

    const tally = kinds.reduce<Record<string, number>>((acc, kind) => {
      acc[kind] = (acc[kind] ?? 0) + 1;
      return acc;
    }, {});

    // Pinned so that a wording change in content/trophies.json that quietly
    // breaks a derivation shows up here rather than as a missing link.
    expect(tally).toEqual({
      platinum: 1,
      "full-completion": 1,
      mission: 7,
      chapter: 5,
      counter: 11,
      group: 1,
      unfollowed: 29,
    });
  });

  it("derives the seven trophies that name a mission", () => {
    const named = live.filter(
      (trophy) => trophyTarget(trophy, content).kind === "mission",
    );
    expect(named).toHaveLength(7);
  });

  /*
   * The strongest check in this file. content/missions.json independently
   * records `trophyCorroborated` on the missions a trophy requires by name,
   * authored before this roadmap existed. If the two ever disagree, one of
   * them is wrong and a reader is being sent to the wrong mission.
   */
  it("agrees with the missions that already claim a trophy corroborates them", () => {
    const derived = new Set(
      live
        .map((trophy) => trophyTarget(trophy, content))
        .filter((target) => target.kind === "mission")
        .map((target) => (target.kind === "mission" ? target.missionId : "")),
    );

    const corroborated = new Set(
      bundle.missions
        .flatMap((chapter) => chapter.items)
        .filter((item) => item.evidence?.trophyCorroborated)
        .map((item) => item.id),
    );

    expect([...derived].sort()).toEqual([...corroborated].sort());
  });

  it("derives all five chapter trophies, final chapter included", () => {
    const chapters = live.filter(
      (trophy) => trophyTarget(trophy, content).kind === "chapter",
    );
    expect(chapters).toHaveLength(5);

    const final = targetOf("t-you-gotta-know-when-to-get-off");
    expect(final.kind).toBe("chapter");
    if (final.kind === "chapter") expect(final.chapterId).toBe("ch05");
  });

  it("maps Complete Chapter 3 to ch03, not to the third item", () => {
    const target = targetOf("t-vice-city-baby");
    expect(target.kind).toBe("chapter");
    if (target.kind === "chapter") expect(target.chapterId).toBe("ch03");
  });

  it("refuses to guess which mission is a character's last", () => {
    const ids = [
      "t-road-to-rehabilitation",
      "t-this-was-no-boat-accident",
      "t-the-lone-rider",
      "t-supply-and-demand",
      "t-spin-on-this",
    ];

    for (const id of ids) {
      const target = targetOf(id);
      expect(target.kind).toBe("unfollowed");
      if (target.kind === "unfollowed") {
        /*
         * Checked against the dictionary rather than a substring, so the
         * assertion follows the copy instead of holding a second copy of it.
         * The regex stays as well: it is the part of the sentence that has to
         * survive translation, because the reason we refuse to guess is that
         * the published order changes between playthroughs. A Spanish
         * rewrite that dropped that clause would still match the first line.
         */
        expect(target.why).toBe(COPY.whyLastMission);
        expect(target.why).toMatch(/orden publicado cambia/);
      }
    }
  });

  it("says so plainly where no source states a requirement", () => {
    const unstated = live.filter((trophy) => trophy.requirement === null);
    expect(unstated).toHaveLength(6);

    for (const trophy of unstated) {
      const target = trophyTarget(trophy, content);
      expect(target.kind).toBe("unfollowed");
      if (target.kind === "unfollowed") {
        expect(target.why).toBe(COPY.whyNoSource);
        expect(target.why).toMatch(/[Nn]inguna fuente/);
      }
    }
  });

  it("points mission trophies at the mission's own walkthrough page", () => {
    const target = targetOf("t-just-like-paradise");
    expect(target.kind).toBe("mission");
    if (target.kind === "mission") {
      expect(target.missionId).toBe("m-gone-fishing");
      expect(target.where.href).toBe("/missions/gone-fishing");
    }
  });
});

describe("counter links", () => {
  it("links twelve trophies to a tracked counter", () => {
    const tracked = live.filter((trophy) => {
      const kind = trophyTarget(trophy, content).kind;
      return kind === "counter" || kind === "group";
    });
    expect(tracked).toHaveLength(12);
  });

  it("points every authored link at a counter that exists", () => {
    for (const trophy of live) {
      if (!trophy.tracks) continue;
      const target = trophyTarget(trophy, content);
      expect(["counter", "group"]).toContain(target.kind);
    }
  });

  it("resolves 'every one of them' to the published total", () => {
    // "Meditate at every spot in Leonida" — 18 spots exist, 100% asks 15.
    const target = targetOf("t-positive-mental-attitude");
    expect(target.kind).toBe("counter");
    if (target.kind === "counter") {
      expect(target.need).toBe(18);
      expect(target.requirement.required).toBe(15);
    }
  });

  it("finds the one trophy asking for more than 100% does", () => {
    const beyond = live.filter((trophy) => {
      const target = trophyTarget(trophy, content);
      return target.kind === "counter" && target.demand === "beyond-100";
    });
    expect(beyond.map((trophy) => trophy.id)).toEqual([
      "t-positive-mental-attitude",
    ]);
  });

  it("knows which counter trophies arrive on the way to 100%", () => {
    const free = live.filter((trophy) => {
      const target = trophyTarget(trophy, content);
      return target.kind === "counter" && target.demand === "free-with-100";
    });
    // 250 of 300 stunts, 3 of 15 card sets, 5 of 8 vaults, 20 of 30 races,
    // 50 of 70 challenges, 100 of 200 vehicles.
    expect(free).toHaveLength(6);
  });

  it("treats Strangers & Freaks as work beyond the checklist", () => {
    const target = targetOf("t-strangers-and-freaks");
    expect(target.kind).toBe("group");
    if (target.kind === "group") {
      expect(target.need).toBe(8);
      expect(target.group.items).toHaveLength(16);
      expect(target.demand).toBe("beyond-100");
    }
  });

  it("never claims a need larger than the published total", () => {
    for (const trophy of live) {
      const target = trophyTarget(trophy, content);
      if (target.kind === "counter" && target.need !== null) {
        const total = target.requirement.totalAvailable;
        if (total !== null) expect(target.need).toBeLessThanOrEqual(total);
      }
    }
  });

  it("carries a caveat wherever the two counters may differ", () => {
    // Vehicles: nobody says whether the 281 standouts count toward the trophy.
    const target = targetOf("t-whip-it-good");
    expect(target.kind).toBe("counter");
    if (target.kind === "counter") {
      expect(target.caveat).toContain("standout");
    }
  });

  it("compares demand the way a player would read it", () => {
    expect(trophyDemand(250, 300)).toBe("free-with-100");
    expect(trophyDemand(42, 42)).toBe("same-as-100");
    expect(trophyDemand(18, 15)).toBe("beyond-100");
    expect(trophyDemand(null, 15)).toBe("unknown");
    expect(trophyDemand(18, null)).toBe("unknown");
  });

  it("has a label and help text for every demand", () => {
    for (const demand of Object.keys(DEMAND_LABEL)) {
      expect(DEMAND_LABEL[demand as keyof typeof DEMAND_LABEL]).toBeTruthy();
    }
  });
});

describe("missability, which is not the same as expiring", () => {
  /*
   * The constraint this whole feature was built against. Child's Play is
   * time-limited and Family Matters depends on it, but the claim on that
   * mission says recoverable — so the trophy is NOT missable, and must never
   * be listed as one.
   */
  it("does not call a trophy missable because its mission can expire", () => {
    const target = targetOf("t-family-matters");
    expect(target.kind).toBe("mission");

    const risk = trophyRisk(byId("t-family-matters"), target, content);
    expect(risk?.level).toBe("recoverable");
    // The wording must not call the mission time-limited: its warning is about
    // failing it, not about the chance at it closing.
    expect(risk?.note).not.toContain("time-limited");
    expect(genuinelyMissable(live, content)).not.toContain(
      byId("t-family-matters"),
    );
  });

  it("reports no trophy as genuinely missable, because none is", () => {
    expect(genuinelyMissable(live, content)).toEqual([]);
  });

  it("keeps the one disputed claim as disputed, not as a warning", () => {
    const trophy = byId("t-positive-mental-attitude");
    const risk = trophyRisk(trophy, trophyTarget(trophy, content), content);
    expect(risk?.level).toBe("disputed");
  });

  it("raises no risk at all for a trophy nothing touches", () => {
    const trophy = byId("t-sneakthief");
    expect(trophyRisk(trophy, trophyTarget(trophy, content), content)).toBe(
      null,
    );
  });

  it("never raises a risk from a counter, however time-limited", () => {
    for (const trophy of live) {
      const target = trophyTarget(trophy, content);
      if (target.kind !== "counter" && target.kind !== "group") continue;
      const risk = trophyRisk(trophy, target, content);
      // Only a claim on the trophy itself may do it, and one trophy has one.
      if (risk) expect(trophy.missable).not.toBe(null);
    }
  });
});

describe("the platinum roadmap", () => {
  it("starts with nothing earned and everything outstanding", () => {
    const plan = platinumRoadmap(live, content, emptyProgress());
    expect(plan.total).toBe(55);
    expect(plan.earned).toBe(0);
    expect(plan.remainingTracked + plan.remainingUnfollowed).toBe(55);
  });

  it("counts the 28 hidden trophies without naming them", () => {
    const plan = platinumRoadmap(live, content, emptyProgress());
    expect(plan.remainingHidden).toBe(28);
  });

  it("earns the platinum when the other 54 are ticked", () => {
    const checked = new Set(
      live.filter((t) => t.tier !== "platinum").map((t) => t.id),
    );
    const plan = platinumRoadmap(live, content, emptyProgress({ checked }));
    expect(plan.earned).toBe(55);
    expect(plan.steps.find((s) => s.target.kind === "platinum")?.earned).toBe(
      true,
    );
  });

  it("counts down the platinum as other trophies are ticked", () => {
    const checked = new Set(["t-sneakthief", "t-gunslinger"]);
    const plan = platinumRoadmap(live, content, emptyProgress({ checked }));
    const step = plan.steps.find((s) => s.target.kind === "platinum");
    expect(step?.outstanding).toBe(fill(COPY.outstandingOtherMany, { count: "52" }));
  });

  it("reads a partial count off the tracker", () => {
    const progress = emptyProgress({ counts: { "r-stunts": 100 } });
    const step = roadmapStep(
      byId("t-cunning-stunts"),
      targetOf("t-cunning-stunts"),
      progress,
      live,
    );
    expect(step.earned).toBe(false);
    expect(step.percent).toBe(40);
    // Built from the template so the assertion follows the copy, but the two
    // numbers are still checked literally: they are the arithmetic this test
    // exists for, and a template that dropped one would otherwise pass.
    expect(step.outstanding).toBe(
      fill(COPY.outstandingMoreOf, { remaining: "150", total: "250" }),
    );
    expect(step.outstanding).toMatch(/150/);
    expect(step.outstanding).toMatch(/250/);
  });

  it("earns a counter trophy below the 100% threshold", () => {
    const progress = emptyProgress({ counts: { "r-stunts": 250 } });
    const step = roadmapStep(
      byId("t-cunning-stunts"),
      targetOf("t-cunning-stunts"),
      progress,
      live,
    );
    expect(step.earned).toBe(true);
    expect(step.outstanding).toBe(null);
  });

  it("treats a hand-ticked requirement as all of it", () => {
    const progress = emptyProgress({ checked: new Set(["r-card-sets"]) });
    const step = roadmapStep(
      byId("t-dont-touch-my-deck"),
      targetOf("t-dont-touch-my-deck"),
      progress,
      live,
    );
    expect(step.earned).toBe(true);
  });

  it("follows chapter progress mission by mission", () => {
    const chapter = bundle.missions.find((c) => c.id === "ch01");
    const ids = (chapter?.items ?? []).map((item) => item.id);
    const progress = emptyProgress({ checked: new Set(ids.slice(0, 11)) });

    const step = roadmapStep(
      byId("t-paradise-lost"),
      targetOf("t-paradise-lost"),
      progress,
      live,
    );
    expect(step.percent).toBe(50);
    expect(step.outstanding).toBe(fill(COPY.outstandingChapterMissions, { count: "11", total: "22" }));
  });

  it("earns a mission trophy from the mission tick alone", () => {
    const progress = emptyProgress({ checked: new Set(["m-gone-fishing"]) });
    const step = roadmapStep(
      byId("t-just-like-paradise"),
      targetOf("t-just-like-paradise"),
      progress,
      live,
    );
    expect(step.earned).toBe(true);
  });

  it("counts Strangers & Freaks strands toward the eight needed", () => {
    const sf = bundle.allGroups.find((g) => g.id === "strangers-and-freaks");
    const ids = (sf?.items ?? []).map((item) => item.id).slice(0, 4);
    const step = roadmapStep(
      byId("t-strangers-and-freaks"),
      targetOf("t-strangers-and-freaks"),
      emptyProgress({ checked: new Set(ids) }),
      live,
    );
    expect(step.outstanding).toBe(fill(COPY.outstandingMoreOf, { remaining: "4", total: "8" }));
    expect(step.percent).toBe(50);
  });

  it("reports the 100% trophy against the 35 requirements", () => {
    const step = roadmapStep(
      byId(FULL_COMPLETION_TROPHY),
      targetOf(FULL_COMPLETION_TROPHY),
      emptyProgress(),
      live,
    );
    expect(step.outstanding).toBe(fill(COPY.outstandingRequirements, { count: "35", total: "35" }));
    expect(step.earned).toBe(false);
  });

  it("gives every outstanding trophy something to say", () => {
    const plan = platinumRoadmap(live, content, emptyProgress());
    for (const step of plan.steps) {
      if (!step.earned) expect(step.outstanding).toBeTruthy();
    }
  });

  it("puts what you can act on first and the platinum last", () => {
    const plan = platinumRoadmap(
      live,
      content,
      emptyProgress({ counts: { "r-stunts": 100 } }),
    );
    expect(plan.steps[0].trophy.id).toBe("t-cunning-stunts");
    expect(plan.steps[plan.steps.length - 1].target.kind).toBe("platinum");
  });

  it("separates what 100% covers from what it does not", () => {
    const plan = platinumRoadmap(live, content, emptyProgress());
    expect(plan.freeWith100).toBe(6);
    expect(plan.beyond100).toBe(2);
  });
});

describe("borrowed difficulty and time figures", () => {
  /*
   * Two competitors publish a platinum time and one publishes a difficulty
   * score. We publish neither as our own, but staying silent read as never
   * having looked — so each claim is recorded with whose it is and why to
   * doubt it. These tests keep that shape.
   */
  const estimates = bundle.trophyEstimates;
  const sourceIds = new Set(bundle.sources.map((source) => source.id));

  it("records claims for both time and difficulty", () => {
    expect(estimates.filter((e) => e.kind === "platinum-time")).toHaveLength(2);
    expect(
      estimates.filter((e) => e.kind === "platinum-difficulty"),
    ).toHaveLength(2);
  });

  it("names a real source for every claim", () => {
    for (const estimate of estimates) {
      expect(sourceIds.has(estimate.sourceId)).toBe(true);
    }
  });

  it("gives every claim a basis and a weakness", () => {
    // A claim with no stated weakness is one nobody examined, and an
    // unexamined figure on this page is indistinguishable from an invented one.
    for (const estimate of estimates) {
      expect(estimate.basis.length).toBeGreaterThan(20);
      expect(estimate.weakness.length).toBeGreaterThan(20);
    }
  });

  it("flags the commercial interest behind the time figure", () => {
    const timesaver = bundle.sources.find((s) => s.id === "timesaver");
    expect(timesaver?.independenceNote).toMatch(/sell/i);
    expect(timesaver?.independentOrigin).toBe("not-established");
  });

  it("treats the two matching 200-hour figures as possibly one", () => {
    const keengamer = bundle.sources.find((s) => s.id === "keengamer-trophies");
    expect(keengamer?.independenceNote).toMatch(/share an origin|not necessarily/i);
    expect(keengamer?.independentOrigin).toBe("not-established");
  });

  it("never stores a borrowed figure as a number we could print bare", () => {
    // `label` is a string in the source's own words on purpose. A numeric
    // field would invite a template that renders "200 hours" with no
    // attribution and no caveat attached.
    for (const estimate of estimates) {
      expect(typeof estimate.label).toBe("string");
      expect(estimate).not.toHaveProperty("hours");
      expect(estimate).not.toHaveProperty("rating");
    }
  });
});

describe("the Xbox side of the list", () => {
  it("records 55 achievements for 1,000 Gamerscore", () => {
    expect(bundle.trophyXbox?.achievements).toBe(55);
    expect(bundle.trophyXbox?.gamerscore).toBe(1000);
  });

  it("matches the trophy count, because it is the same list", () => {
    expect(bundle.trophyXbox?.achievements).toBe(live.length);
  });

  it("says there is no platinum on Xbox", () => {
    // "Mythic" is the achievement's own name on Xbox, so it survives the
    // translation unchanged; the claim around it is now Spanish.
    expect(bundle.trophyXbox?.platinumEquivalent).toMatch(/no hay platino/i);
    expect(bundle.trophyXbox?.platinumEquivalent).toMatch(/Mythic/);
  });

  it("cites more than one source for the totals", () => {
    const ids = new Set(bundle.sources.map((source) => source.id));
    const cited = bundle.trophyXbox?.sources ?? [];
    expect(cited.length).toBeGreaterThanOrEqual(2);
    for (const id of cited) expect(ids.has(id)).toBe(true);
  });

  it("publishes no per-achievement Gamerscore, which we have not read", () => {
    for (const trophy of live) {
      expect(trophy).not.toHaveProperty("gamerscore");
      expect(trophy).not.toHaveProperty("points");
    }
  });
});

describe("the sources the page prints", () => {
  const cited = trophySourceIds(
    live,
    bundle.trophyEstimates,
    bundle.trophyXbox,
  );

  it("lists only what the trophy content rests on", () => {
    // The page used to print all of sources.json on a trophy page.
    expect(cited.size).toBeLessThan(20);
    expect(bundle.sources.length).toBeGreaterThan(300);
  });

  it("includes every source a trophy, estimate or the Xbox totals cite", () => {
    for (const trophy of live) {
      for (const id of trophy.evidence?.sources ?? []) {
        expect(cited.has(id)).toBe(true);
      }
      for (const id of trophy.missable?.evidence?.sources ?? []) {
        expect(cited.has(id)).toBe(true);
      }
    }
    for (const estimate of bundle.trophyEstimates) {
      expect(cited.has(estimate.sourceId)).toBe(true);
    }
    for (const id of bundle.trophyXbox?.sources ?? []) {
      expect(cited.has(id)).toBe(true);
    }
  });

  it("every cited id resolves to a real source", () => {
    const known = new Set(bundle.sources.map((source) => source.id));
    for (const id of cited) expect(known.has(id)).toBe(true);
  });

  it("leaves out sources about other subjects", () => {
    // A vehicle spawn source has no business on the trophy page.
    expect(cited.has("powerpyx-flamingos")).toBe(false);
    expect(cited.has("ign-cards")).toBe(false);
  });
});

describe("what the data does not support", () => {
  /*
   * Guard rails, not features. The audit asked for difficulty ratings and
   * completion times; no source we hold states either, so these must stay
   * absent rather than be filled in later by somebody who assumes a blank
   * field is an oversight.
   */
  it("publishes no difficulty rating for any trophy", () => {
    for (const trophy of live) {
      expect(trophy).not.toHaveProperty("difficulty");
    }
  });

  it("publishes no completion-time estimate for any trophy", () => {
    for (const trophy of live) {
      expect(trophy).not.toHaveProperty("estimatedMinutes");
      expect(trophy).not.toHaveProperty("completionTime");
    }
  });
});
