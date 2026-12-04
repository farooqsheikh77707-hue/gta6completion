import { describe, expect, it } from "vitest";

import { collectContentIssues, parseContentBundle } from "@/lib/content-core";

import { productionContent } from "./helpers";

/**
 * A breakdown that names its classes has to add up.
 *
 * The vehicles breakdown used to render seven figures in one column: five
 * classes, a restatement of the 277 that count, and a separate 280 that do
 * not. Adding the column gave 834 against a stated total of 277, and nothing
 * on the page said the rows were different kinds of thing.
 *
 * The rows now carry a role, so the page can total the classes and keep the
 * rest apart. These tests hold the arithmetic that makes that honest — a
 * "Adds up to 277" line under five numbers is a claim, and claims on this
 * site get checked.
 */

const bundle = parseContentBundle(productionContent());

const withClasses = bundle.allGroups.filter((group) =>
  group.breakdown.some((part) => part.role === "class"),
);

describe("breakdowns that name their classes", () => {
  it("exist, or these tests are checking nothing", () => {
    expect(withClasses.length).toBeGreaterThan(0);
  });

  it("add up to the category total", () => {
    for (const group of withClasses) {
      const classes = group.breakdown.filter((part) => part.role === "class");
      const sum = classes.reduce((acc, part) => acc + (part.total ?? 0), 0);

      expect(group.total, `${group.id} states no total`).not.toBeNull();
      expect(sum, `${group.id} classes`).toBe(group.total);
    }
  });

  it("give every class row a total", () => {
    // A class with no number cannot be summed, and a sum that silently
    // skipped it would still print a confident "adds up to".
    for (const group of withClasses) {
      for (const part of group.breakdown) {
        if (part.role !== "class") continue;
        expect(part.total, `${group.id}/${part.name}`).not.toBeNull();
      }
    }
  });

  it("never restate the total as a different number", () => {
    for (const group of bundle.allGroups) {
      for (const part of group.breakdown) {
        if (part.role !== "total" || part.total === null) continue;
        expect(part.total, `${group.id}/${part.name}`).toBe(group.total);
      }
    }
  });

  it("keep excluded sets out of the sum", () => {
    // The 280 standout vehicles and the 130 weapon variants are real and
    // deliberately not part of the total. If either were marked a class the
    // sum check above would fail, so this records why they are not.
    const excluded = bundle.allGroups.flatMap((group) =>
      group.breakdown.filter((part) => part.role === "excluded"),
    );

    expect(excluded.length).toBeGreaterThan(0);

    for (const part of excluded) {
      expect(part.total).not.toBeNull();
    }
  });
});

describe("the build gate", () => {
  it("passes on the content as it stands", () => {
    expect(collectContentIssues(bundle)).toEqual([]);
  });

  it("catches a class that stops adding up", () => {
    const broken = structuredClone(bundle);
    const group = broken.allGroups.find((each) =>
      each.breakdown.some((part) => part.role === "class"),
    );
    expect(group).toBeDefined();

    const firstClass = group?.breakdown.find((part) => part.role === "class");
    if (firstClass) firstClass.total = (firstClass.total ?? 0) + 1;

    const issues = collectContentIssues(broken);
    expect(issues.some((issue) => issue.includes("add up to"))).toBe(true);
  });

  it("catches a restated total that disagrees", () => {
    const broken = structuredClone(bundle);
    const group = broken.allGroups.find((each) =>
      each.breakdown.some((part) => part.role === "total"),
    );
    expect(group).toBeDefined();

    const restated = group?.breakdown.find((part) => part.role === "total");
    if (restated) restated.total = (restated.total ?? 0) + 7;

    const issues = collectContentIssues(broken);
    expect(issues.some((issue) => issue.includes("restates the total"))).toBe(
      true,
    );
  });
});
