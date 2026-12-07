import { describe, expect, it } from "vitest";

import {
  computeCompletion,
  computeGroupCompletion,
  resolveRequiredFor100,
} from "../lib/completion";

import { group, item } from "./helpers";

const checkedSet = (...ids: string[]) => new Set(ids);

describe("resolveRequiredFor100", () => {
  it("lets an item override its group", () => {
    expect(resolveRequiredFor100(false, true)).toBe(false);
    expect(resolveRequiredFor100(true, false)).toBe(true);
  });

  it("inherits the group when the item does not say", () => {
    expect(resolveRequiredFor100(undefined, true)).toBe(true);
    expect(resolveRequiredFor100(undefined, false)).toBe(false);
  });

  it("preserves an explicit null rather than treating it as absent", () => {
    expect(resolveRequiredFor100(null, true)).toBeNull();
    expect(resolveRequiredFor100(undefined, null)).toBeNull();
  });

  it("falls back to null when neither level says", () => {
    expect(resolveRequiredFor100(undefined, undefined)).toBeNull();
  });
});

describe("effective total", () => {
  it("uses a confirmed total even when only a few items are entered", () => {
    // "12 of 50 (total unconfirmed)" case from the spec, but confirmed.
    const g = group("signals", [item("a"), item("b"), item("c")], {
      total: 50,
      totalConfirmed: true,
    });

    const result = computeGroupCompletion(g, checkedSet("a", "b", "c"));

    expect(result.requiredEffectiveTotal).toBe(50);
    expect(result.requiredCompleted).toBe(3);
    expect(result.percent).toBe(6);
    expect(result.provisional).toBe(false);
  });

  it("uses the known item count when the total is unknown, and is provisional", () => {
    const items = Array.from({ length: 12 }, (_, i) => item(`m${i}`));
    const g = group("murals", items, { total: null, totalConfirmed: false });

    const result = computeGroupCompletion(g, checkedSet("m0", "m1", "m2"));

    expect(result.requiredEffectiveTotal).toBe(12);
    expect(result.percent).toBe(25);
    expect(result.provisional).toBe(true);
    expect(result.provisionalReasons.join(" ")).toContain(
      "el total todavía no está confirmado",
    );
  });

  it("keeps a confirmed total of 100 when 70 items are entered", () => {
    const items = Array.from({ length: 70 }, (_, i) => item(`i${i}`));
    const g = group("big", items, { total: 100, totalConfirmed: true });

    const result = computeGroupCompletion(
      g,
      checkedSet(...items.slice(0, 70).map((i) => i.id)),
    );

    expect(result.requiredEffectiveTotal).toBe(100);
    expect(result.requiredCompleted).toBe(70);
    expect(result.percent).toBe(70);
    // The requirements are known even though 30 items are not entered yet.
    expect(result.provisional).toBe(false);
    expect(result.fullyEntered).toBe(false);
  });

  it("never divides by zero for a category with no known items", () => {
    const g = group("unmapped", []);

    const result = computeGroupCompletion(g, checkedSet());

    expect(result.requiredEffectiveTotal).toBe(0);
    expect(result.percent).toBe(0);
    expect(Number.isNaN(result.percent)).toBe(false);
    expect(result.ratio).toBe(0);
  });
});

describe("requiredFor100: null", () => {
  it("excludes unclear items from the numerator and the denominator", () => {
    const g = group(
      "mixed",
      [item("a"), item("b"), item("unclear", { requiredFor100: null })],
      { total: null, totalConfirmed: false },
    );

    const result = computeGroupCompletion(g, checkedSet("a", "unclear"));

    expect(result.requiredEffectiveTotal).toBe(2);
    expect(result.requiredCompleted).toBe(1);
    expect(result.unclearCount).toBe(1);
    expect(result.percent).toBe(50);
  });

  it("makes the overall result provisional even when every total is confirmed", () => {
    const g = group("mixed", [item("a"), item("unclear", { requiredFor100: null })], {
      total: 1,
      totalConfirmed: true,
    });

    const overall = computeCompletion([g], checkedSet("a"));

    expect(overall.label).toBe("provisional");
    expect(overall.provisionalReasons.join(" ")).toContain(
      "no se sabe si cuenta",
    );
  });

  it("does not treat a null category as optional", () => {
    const g = group("unknown-requirement", [item("a"), item("b")], {
      requiredFor100: null,
    });

    const result = computeGroupCompletion(g, checkedSet("a"));

    // Not counted as optional, not counted in the %, and flagged.
    expect(result.optionalEffectiveTotal).toBe(0);
    expect(result.requiredEffectiveTotal).toBe(0);
    expect(result.unclearCount).toBe(2);
    expect(result.provisional).toBe(true);
  });
});

describe("optional content", () => {
  it("counts separately and never enters the main percentage", () => {
    const required = group("story", [item("r1"), item("r2")], {
      total: 2,
      totalConfirmed: true,
    });
    const optional = group("stunts", [item("o1"), item("o2")], {
      requiredFor100: false,
      total: 20,
      totalConfirmed: true,
    });

    const overall = computeCompletion(
      [required, optional],
      checkedSet("r1", "o1", "o2"),
    );

    expect(overall.requiredEffectiveTotal).toBe(2);
    expect(overall.requiredCompleted).toBe(1);
    expect(overall.percent).toBe(50);
    expect(overall.optionalCompleted).toBe(2);
    expect(overall.optionalEffectiveTotal).toBe(20);
  });

  it("honours an item that opts back into the main percentage", () => {
    const g = group(
      "mostly-optional",
      [item("o1"), item("counts", { requiredFor100: true })],
      { requiredFor100: false },
    );

    const result = computeGroupCompletion(g, checkedSet("counts"));

    expect(result.requiredEffectiveTotal).toBe(1);
    expect(result.requiredCompleted).toBe(1);
    expect(result.percent).toBe(100);
  });
});

describe("removed items", () => {
  it("never count, even when they are still checked", () => {
    const g = group(
      "signals",
      [item("a"), item("b"), item("gone", { status: "removed" })],
      { total: null, totalConfirmed: false },
    );

    const result = computeGroupCompletion(g, checkedSet("a", "gone"));

    expect(result.requiredEffectiveTotal).toBe(2);
    expect(result.requiredCompleted).toBe(1);
    expect(result.percent).toBe(50);
    // Still reported so the UI can show "removed: was incorrect".
    expect(result.removedCheckedCount).toBe(1);
  });

  it("does not let a removed item push a group to 100%", () => {
    const g = group("g", [item("a"), item("gone", { status: "removed" })], {
      total: 2,
      totalConfirmed: true,
    });

    const result = computeGroupCompletion(g, checkedSet("a", "gone"));

    expect(result.percent).toBe(50);
  });
});

describe("overall completion", () => {
  it("sums effective totals instead of averaging category percentages", () => {
    const small = group("small", [item("s1")], {
      total: 1,
      totalConfirmed: true,
    });
    const large = group(
      "large",
      Array.from({ length: 99 }, (_, i) => item(`l${i}`)),
      { total: 99, totalConfirmed: true },
    );

    const overall = computeCompletion([small, large], checkedSet("s1"));

    // Averaging the two categories would read 50%. Summing reads 1%.
    expect(overall.requiredEffectiveTotal).toBe(100);
    expect(overall.requiredCompleted).toBe(1);
    expect(overall.percent).toBe(1);
  });

  it("keeps category and overall denominators consistent", () => {
    const a = group("a", [item("a1"), item("a2")], {
      total: 10,
      totalConfirmed: true,
    });
    const b = group("b", [item("b1")], { total: 5, totalConfirmed: true });

    const overall = computeCompletion([a, b], checkedSet("a1"));
    const summed = overall.groups.reduce(
      (acc, g) => acc + g.requiredEffectiveTotal,
      0,
    );

    expect(summed).toBe(overall.requiredEffectiveTotal);
  });

  it("floors the percentage so 99.6% is never shown as 100%", () => {
    const items = Array.from({ length: 250 }, (_, i) => item(`i${i}`));
    const g = group("g", items, { total: 250, totalConfirmed: true });

    const overall = computeCompletion(
      [g],
      checkedSet(...items.slice(0, 249).map((i) => i.id)),
    );

    expect(overall.percent).toBe(99);
  });

  it("labels a confirmed, fully checked set as Verified 100%", () => {
    const g = group("g", [item("a"), item("b")], {
      total: 2,
      totalConfirmed: true,
    });

    const overall = computeCompletion([g], checkedSet("a", "b"));

    expect(overall.label).toBe("verified-100");
    expect(overall.percent).toBe(100);
  });

  it("labels a confirmed but incomplete set as Requirements confirmed", () => {
    const g = group("g", [item("a"), item("b")], {
      total: 2,
      totalConfirmed: true,
    });

    expect(computeCompletion([g], checkedSet("a")).label).toBe(
      "requirements-confirmed",
    );
  });

  it("is provisional when any one category total is unconfirmed", () => {
    const confirmed = group("a", [item("a1")], {
      total: 1,
      totalConfirmed: true,
    });
    const unconfirmed = group("b", [item("b1")]);

    const overall = computeCompletion([confirmed, unconfirmed], checkedSet("a1", "b1"));

    expect(overall.label).toBe("provisional");
    expect(overall.percent).toBe(100);
  });

  it("reports 0% rather than 100% when nothing is known at all", () => {
    const overall = computeCompletion([group("empty", [])], checkedSet());

    expect(overall.percent).toBe(0);
    expect(overall.label).toBe("provisional");
  });

  it("never claims 'Requirements confirmed' with no content at all", () => {
    // The launch-day state: nothing published yet. Knowing nothing is not the
    // same as having confirmed that nothing is required.
    const overall = computeCompletion([], checkedSet());

    expect(overall.requiredEffectiveTotal).toBe(0);
    expect(overall.percent).toBe(0);
    expect(overall.label).toBe("provisional");
    expect(overall.provisionalReasons.join(" ")).toMatch(
      /todavía no hay elementos obligatorios publicados/i,
    );
  });

  it("stays provisional when every published category is optional", () => {
    const optionalOnly = group("stunts", [item("o1"), item("o2")], {
      requiredFor100: false,
      total: 2,
      totalConfirmed: true,
    });

    expect(computeCompletion([optionalOnly], checkedSet("o1")).label).toBe(
      "provisional",
    );
  });

  it("ignores checked ids that belong to no known item", () => {
    const g = group("g", [item("a")], { total: 1, totalConfirmed: true });

    const overall = computeCompletion([g], checkedSet("a", "id-from-the-future"));

    expect(overall.requiredCompleted).toBe(1);
    expect(overall.percent).toBe(100);
  });
});
