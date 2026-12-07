import type { GroupKind, ItemStatus, RequiredFor100 } from "./types";
import { formatCount } from "./locale";
import { fill, ui } from "./ui";

/**
 * The completion engine.
 *
 *   completion % = completed required items / effective required total * 100
 *
 * The same denominator feeds both the per-category and the overall number, so
 * they can never disagree. Category percentages are never averaged.
 *
 * Pure and isomorphic: this runs on the server for static HTML and in the
 * browser on every tap, so it must stay free of platform imports.
 */

/** The engine only needs these three fields, so slim payloads work too. */
export type CompletionItemInput = {
  id: string;
  status: ItemStatus;
  /** Already resolved against the group default by resolveRequiredFor100. */
  requiredFor100: RequiredFor100;
};

export type CompletionGroupInput = {
  id: string;
  name: string;
  kind: GroupKind;
  slug: string | null;
  requiredFor100: RequiredFor100;
  total: number | null;
  totalConfirmed: boolean;
  items: readonly CompletionItemInput[];
};

export type CompletionLabel =
  | "provisional"
  | "requirements-confirmed"
  | "verified-100";

/*
 * "100% confirmado", not "100% verificado". This label is only reached when
 * every required total is confirmed and nothing is left unclear, so the
 * stronger word is the accurate one -- and it keeps the loose "verificado"
 * out of a place where it would blur into the badge vocabulary.
 */
export const COMPLETION_LABEL_TEXT: Record<CompletionLabel, string> =
  ui.completion;

export type GroupCompletion = {
  groupId: string;
  name: string;
  kind: GroupKind;
  slug: string | null;
  /** Required items checked off. */
  requiredCompleted: number;
  /** Denominator: the stated total when confirmed, else the known count. */
  requiredEffectiveTotal: number;
  /** Required items we can actually list today. */
  requiredKnownCount: number;
  optionalCompleted: number;
  optionalEffectiveTotal: number;
  /** Active items whose requiredFor100 is null — excluded from the %. */
  unclearCount: number;
  /** Checked ids whose item has since been marked removed. */
  removedCheckedCount: number;
  percent: number;
  ratio: number;
  totalConfirmed: boolean;
  /** True when the stated total is confirmed and every item is entered. */
  fullyEntered: boolean;
  provisional: boolean;
  provisionalReasons: string[];
};

export type OverallCompletion = {
  requiredCompleted: number;
  requiredEffectiveTotal: number;
  percent: number;
  ratio: number;
  label: CompletionLabel;
  provisional: boolean;
  provisionalReasons: string[];
  optionalCompleted: number;
  optionalEffectiveTotal: number;
  unclearCount: number;
  removedCheckedCount: number;
  groups: GroupCompletion[];
};

/**
 * An item's own value wins; `undefined` means "inherit the group".
 * `null` is an explicit "not known yet" and must survive resolution, so this
 * cannot use `??` (which would swallow it).
 */
export function resolveRequiredFor100(
  itemValue: RequiredFor100 | undefined,
  groupValue: RequiredFor100 | undefined,
): RequiredFor100 {
  if (itemValue !== undefined) return itemValue;
  if (groupValue !== undefined) return groupValue;
  return null;
}

/** Floor, never round: 99.6% must never be shown as 100%. */
function toPercent(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((completed / total) * 100)));
}

export function computeGroupCompletion(
  group: CompletionGroupInput,
  checked: ReadonlySet<string>,
): GroupCompletion {
  const active = group.items.filter((item) => item.status === "active");

  const required = active.filter((item) => item.requiredFor100 === true);
  const optional = active.filter((item) => item.requiredFor100 === false);
  const unclear = active.filter((item) => item.requiredFor100 === null);

  const requiredCompleted = required.filter((item) => checked.has(item.id))
    .length;
  const optionalCompleted = optional.filter((item) => checked.has(item.id))
    .length;
  const removedCheckedCount = group.items.filter(
    (item) => item.status === "removed" && checked.has(item.id),
  ).length;

  const hasStatedTotal = group.totalConfirmed && group.total !== null;

  // A confirmed total is the denominator even when most items are not entered
  // yet ("12 of 50"). Math.max guards against a stated total that is smaller
  // than the number of known items; `npm run validate` fails on that anyway.
  const requiredEffectiveTotal =
    group.requiredFor100 === true && hasStatedTotal
      ? Math.max(group.total as number, required.length)
      : required.length;

  const optionalEffectiveTotal =
    group.requiredFor100 === false && hasStatedTotal
      ? Math.max(group.total as number, optional.length)
      : optional.length;

  const provisionalReasons: string[] = [];
  if (group.requiredFor100 === null) {
    provisionalReasons.push(
      fill(ui.provisional.countsUnconfirmed, { name: group.name }),
    );
  } else if (group.requiredFor100 === true && !hasStatedTotal) {
    provisionalReasons.push(
      fill(ui.provisional.totalUnconfirmed, { name: group.name }),
    );
  }
  if (unclear.length > 0) {
    provisionalReasons.push(
      unclear.length === 1
        ? fill(ui.provisional.itemsUnclearOne, { name: group.name })
        : fill(ui.provisional.itemsUnclearMany, {
            name: group.name,
            count: formatCount(unclear.length),
          }),
    );
  }

  return {
    groupId: group.id,
    name: group.name,
    kind: group.kind,
    slug: group.slug,
    requiredCompleted,
    requiredEffectiveTotal,
    requiredKnownCount: required.length,
    optionalCompleted,
    optionalEffectiveTotal,
    unclearCount: unclear.length,
    removedCheckedCount,
    percent: toPercent(requiredCompleted, requiredEffectiveTotal),
    ratio:
      requiredEffectiveTotal > 0
        ? requiredCompleted / requiredEffectiveTotal
        : 0,
    totalConfirmed: group.totalConfirmed,
    fullyEntered: hasStatedTotal && required.length >= (group.total as number),
    provisional: provisionalReasons.length > 0,
    provisionalReasons,
  };
}

export function computeCompletion(
  groups: readonly CompletionGroupInput[],
  checked: ReadonlySet<string>,
): OverallCompletion {
  const groupResults = groups.map((group) =>
    computeGroupCompletion(group, checked),
  );

  // Sum the effective totals. Never average the percentages.
  const requiredCompleted = sum(groupResults, (g) => g.requiredCompleted);
  const requiredEffectiveTotal = sum(
    groupResults,
    (g) => g.requiredEffectiveTotal,
  );

  const provisionalReasons = groupResults.flatMap((g) => g.provisionalReasons);

  // Knowing nothing is not the same as having confirmed that nothing is
  // required. With no required items anywhere, the result can only ever be
  // provisional — otherwise an empty site would claim "Requirements confirmed".
  if (requiredEffectiveTotal === 0) {
    provisionalReasons.unshift(
      ui.provisional.nothingPublished,
    );
  }

  const provisional = provisionalReasons.length > 0;

  const complete =
    requiredEffectiveTotal > 0 && requiredCompleted >= requiredEffectiveTotal;

  const label: CompletionLabel = provisional
    ? "provisional"
    : complete
      ? "verified-100"
      : "requirements-confirmed";

  return {
    requiredCompleted,
    requiredEffectiveTotal,
    percent: toPercent(requiredCompleted, requiredEffectiveTotal),
    ratio:
      requiredEffectiveTotal > 0
        ? requiredCompleted / requiredEffectiveTotal
        : 0,
    label,
    provisional,
    provisionalReasons,
    optionalCompleted: sum(groupResults, (g) => g.optionalCompleted),
    optionalEffectiveTotal: sum(groupResults, (g) => g.optionalEffectiveTotal),
    unclearCount: sum(groupResults, (g) => g.unclearCount),
    removedCheckedCount: sum(groupResults, (g) => g.removedCheckedCount),
    groups: groupResults,
  };
}

function sum<T>(items: readonly T[], pick: (item: T) => number): number {
  return items.reduce((acc, item) => acc + pick(item), 0);
}
