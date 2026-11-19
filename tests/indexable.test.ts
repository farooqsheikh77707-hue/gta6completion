import { describe, expect, it } from "vitest";

import {
  aggregateIsIndexable,
  CONFIRMED_ITEM_THRESHOLD,
  groupIsIndexable,
  hubIsIndexable,
  missionsPageIsIndexable,
} from "../lib/indexable";

import { CROSS_CHECK_AGREEMENT } from "../lib/types";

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

describe("cross-checked compiled data", () => {
  const crossChecked = (count: number, agreement: number) =>
    Array.from({ length: count }, (_, n) =>
      trackedItem(`x${n}`, {
        verification: "community-reported",
        agreement,
      }),
    );

  it("counts toward the threshold once enough sources agree", () => {
    const group = trackedGroup("missions", crossChecked(10, 4));

    expect(groupIsIndexable(group).indexable).toBe(true);
  });

  it("accepts exactly the agreement threshold", () => {
    const group = trackedGroup(
      "missions",
      crossChecked(10, CROSS_CHECK_AGREEMENT),
    );

    expect(groupIsIndexable(group).indexable).toBe(true);
  });

  it("rejects items one source short of agreement", () => {
    const group = trackedGroup(
      "missions",
      crossChecked(10, CROSS_CHECK_AGREEMENT - 1),
    );

    expect(groupIsIndexable(group).indexable).toBe(false);
  });

  it("rejects community-reported items with no evidence block at all", () => {
    const group = trackedGroup(
      "missions",
      Array.from({ length: 10 }, (_, n) =>
        trackedItem(`x${n}`, { verification: "community-reported" }),
      ),
    );

    expect(groupIsIndexable(group).indexable).toBe(false);
  });

  it("still requires an original hint or note", () => {
    const group = trackedGroup(
      "missions",
      Array.from({ length: 10 }, (_, n) =>
        trackedItem(`x${n}`, {
          verification: "community-reported",
          agreement: 5,
          hint: null,
          notes: null,
        }),
      ),
    );

    expect(groupIsIndexable(group).indexable).toBe(false);
  });

  it("mixes confirmed and cross-checked items toward one threshold", () => {
    const group = trackedGroup("missions", [
      ...Array.from({ length: 5 }, (_, n) => trackedItem(`c${n}`)),
      ...crossChecked(5, 4),
    ]);

    expect(groupIsIndexable(group).indexable).toBe(true);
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

describe("the missions page", () => {
  const sourced = (count: number, prefix: string) =>
    Array.from({ length: count }, (_, n) =>
      trackedItem(`${prefix}${n}`, {
        verification: "community-reported",
        agreement: 4,
        // Per-mission notes are deliberately absent: this page is judged on
        // page-level content, not on a note against all 91 entries.
        hint: null,
        notes: null,
      }),
    );

  const chapter = (
    id: string,
    items: ReturnType<typeof sourced>,
    blurb: string | null,
  ) => ({ ...trackedGroup(id, items), kind: "chapter" as const, blurb });

  it("qualifies with cross-checked missions and an intro for every chapter", () => {
    const decision = missionsPageIsIndexable([
      chapter("ch01", sourced(6, "a"), "Jason and Lucia leave the panhandle."),
      chapter("ch02", sourced(6, "b"), "The pair set up in Vice City."),
    ]);

    expect(decision.indexable).toBe(true);
    expect(decision.reason).toMatch(/12 missions confirmed or cross-checked/);
  });

  it("stays noindex while any chapter has no intro", () => {
    const decision = missionsPageIsIndexable([
      chapter("ch01", sourced(6, "a"), "An intro."),
      chapter("ch02", sourced(6, "b"), null),
    ]);

    expect(decision.indexable).toBe(false);
    expect(decision.reason).toMatch(/ch02/);
  });

  it("treats a whitespace-only intro as missing", () => {
    const decision = missionsPageIsIndexable([
      chapter("ch01", sourced(12, "a"), "   "),
    ]);

    expect(decision.indexable).toBe(false);
  });

  it("does not require a note on every mission", () => {
    // All 12 have no hint and no note, and it still qualifies.
    const decision = missionsPageIsIndexable([
      chapter("ch01", sourced(12, "a"), "An intro of our own."),
    ]);

    expect(decision.indexable).toBe(true);
  });

  it("still needs enough well-evidenced missions", () => {
    const decision = missionsPageIsIndexable([
      chapter("ch01", sourced(9, "a"), "An intro of our own."),
    ]);

    expect(decision.indexable).toBe(false);
    expect(decision.reason).toMatch(/only 9 of 10/);
  });

  it("does not count thinly-sourced missions toward the threshold", () => {
    const thin = Array.from({ length: 12 }, (_, n) =>
      trackedItem(`t${n}`, {
        verification: "community-reported",
        agreement: 2,
        hint: null,
        notes: null,
      }),
    );

    expect(
      missionsPageIsIndexable([chapter("ch01", thin, "An intro.")]).indexable,
    ).toBe(false);
  });

  it("ignores chapters that have no active missions yet", () => {
    const decision = missionsPageIsIndexable([
      chapter("ch01", sourced(12, "a"), "An intro of our own."),
      chapter("ch99", [], null),
    ]);

    expect(decision.indexable).toBe(true);
  });

  it("stays noindex with nothing entered", () => {
    expect(missionsPageIsIndexable([]).indexable).toBe(false);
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
