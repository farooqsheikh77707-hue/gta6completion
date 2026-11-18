import { describe, expect, it } from "vitest";

import {
  aggregateIsIndexable,
  CONFIRMED_ITEM_THRESHOLD,
  groupIsIndexable,
  hubIsIndexable,
} from "../lib/indexable";

import { trackedGroup, trackedItem } from "./helpers";

const confirmedDocumented = (count: number, prefix = "i") =>
  Array.from({ length: count }, (_, n) => trackedItem(`${prefix}${n}`));

describe("the indexing threshold", () => {
  it("passes a category with 10 confirmed, documented items", () => {
    const group = trackedGroup(
      "murals",
      confirmedDocumented(CONFIRMED_ITEM_THRESHOLD),
    );

    expect(groupIsIndexable(group).indexable).toBe(true);
  });

  it("fails a category one item short", () => {
    const group = trackedGroup(
      "murals",
      confirmedDocumented(CONFIRMED_ITEM_THRESHOLD - 1),
    );

    const decision = groupIsIndexable(group);
    expect(decision.indexable).toBe(false);
    expect(decision.reason).toMatch(/9 of 10/);
  });

  it("fails confirmed items that carry no original hint or note", () => {
    const group = trackedGroup(
      "murals",
      Array.from({ length: 20 }, (_, n) =>
        trackedItem(`i${n}`, { hint: null, notes: null }),
      ),
    );

    expect(groupIsIndexable(group).indexable).toBe(false);
  });

  it("accepts a note in place of a hint", () => {
    const group = trackedGroup(
      "murals",
      Array.from({ length: 10 }, (_, n) =>
        trackedItem(`i${n}`, { hint: null, notes: "An original tip." }),
      ),
    );

    expect(groupIsIndexable(group).indexable).toBe(true);
  });

  it("does not count community-reported or unverified items", () => {
    const group = trackedGroup("murals", [
      ...Array.from({ length: 9 }, (_, n) =>
        trackedItem(`c${n}`, { verification: "community-reported" }),
      ),
      ...Array.from({ length: 9 }, (_, n) =>
        trackedItem(`u${n}`, { verification: "unverified" }),
      ),
    ]);

    expect(groupIsIndexable(group).indexable).toBe(false);
  });

  it("counts officially-confirmed items", () => {
    const group = trackedGroup(
      "murals",
      Array.from({ length: 10 }, (_, n) =>
        trackedItem(`i${n}`, { verification: "officially-confirmed" }),
      ),
    );

    expect(groupIsIndexable(group).indexable).toBe(true);
  });

  it("does not count removed items", () => {
    const group = trackedGroup("murals", [
      ...confirmedDocumented(5),
      ...Array.from({ length: 10 }, (_, n) =>
        trackedItem(`gone${n}`, { status: "removed" }),
      ),
    ]);

    expect(groupIsIndexable(group).indexable).toBe(false);
  });
});

describe("a confirmed total is never enough on its own", () => {
  it("fails an empty category that states a confirmed total", () => {
    const group = trackedGroup("signals", [], {
      total: 50,
      totalConfirmed: true,
    });

    expect(groupIsIndexable(group).indexable).toBe(false);
  });

  it("fails a confirmed total with only a few items entered", () => {
    const group = trackedGroup("signals", confirmedDocumented(3), {
      total: 50,
      totalConfirmed: true,
    });

    expect(groupIsIndexable(group).indexable).toBe(false);
  });
});

describe("the fully-documented exception for small categories", () => {
  it("passes a small category where every item is entered and verified", () => {
    const group = trackedGroup("rare", confirmedDocumented(4), {
      total: 4,
      totalConfirmed: true,
    });

    const decision = groupIsIndexable(group);
    expect(decision.indexable).toBe(true);
    expect(decision.reason).toMatch(/fully documented/);
  });

  it("fails when one of those items is not verified", () => {
    const group = trackedGroup(
      "rare",
      [
        ...confirmedDocumented(3),
        trackedItem("x", { verification: "community-reported" }),
      ],
      { total: 4, totalConfirmed: true },
    );

    expect(groupIsIndexable(group).indexable).toBe(false);
  });

  it("fails when the total is not confirmed", () => {
    const group = trackedGroup("rare", confirmedDocumented(4), {
      total: 4,
      totalConfirmed: false,
    });

    expect(groupIsIndexable(group).indexable).toBe(false);
  });

  it("fails a confirmed total of zero", () => {
    const group = trackedGroup("rare", [], { total: 0, totalConfirmed: true });

    expect(groupIsIndexable(group).indexable).toBe(false);
  });
});

describe("hub pages", () => {
  it("become indexable as soon as one category qualifies", () => {
    const groups = [
      trackedGroup("thin", confirmedDocumented(2, "t")),
      trackedGroup("ready", confirmedDocumented(12, "r")),
    ];

    expect(hubIsIndexable(groups).indexable).toBe(true);
  });

  it("stay noindex while every category is thin", () => {
    const groups = [
      trackedGroup("thin-a", confirmedDocumented(2, "a")),
      trackedGroup("thin-b", confirmedDocumented(3, "b")),
    ];

    expect(hubIsIndexable(groups).indexable).toBe(false);
  });

  it("stay noindex with no categories at all", () => {
    expect(hubIsIndexable([]).indexable).toBe(false);
  });
});

describe("aggregate pages (/missions, /activities)", () => {
  it("judge the union of their groups' items", () => {
    const groups = [
      trackedGroup("ch1", confirmedDocumented(6, "a")),
      trackedGroup("ch2", confirmedDocumented(6, "b")),
    ];

    expect(aggregateIsIndexable(groups).indexable).toBe(true);
  });

  it("stay noindex when the union is still thin", () => {
    const groups = [
      trackedGroup("ch1", confirmedDocumented(2, "a")),
      trackedGroup("ch2", confirmedDocumented(3, "b")),
    ];

    expect(aggregateIsIndexable(groups).indexable).toBe(false);
  });

  it("only treat the combined total as confirmed when every group's is", () => {
    const groups = [
      trackedGroup("ch1", confirmedDocumented(2, "a"), {
        total: 2,
        totalConfirmed: true,
      }),
      trackedGroup("ch2", confirmedDocumented(2, "b"), {
        total: 2,
        totalConfirmed: false,
      }),
    ];

    expect(aggregateIsIndexable(groups).indexable).toBe(false);
  });

  it("pass when every group is small but fully documented", () => {
    const groups = [
      trackedGroup("ch1", confirmedDocumented(2, "a"), {
        total: 2,
        totalConfirmed: true,
      }),
      trackedGroup("ch2", confirmedDocumented(2, "b"), {
        total: 2,
        totalConfirmed: true,
      }),
    ];

    expect(aggregateIsIndexable(groups).indexable).toBe(true);
  });

  it("stay noindex with no groups", () => {
    expect(aggregateIsIndexable([]).indexable).toBe(false);
  });
});
