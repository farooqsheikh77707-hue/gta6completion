"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import {
  Badge,
  ConflictBadge,
  CrossCheckedBadge,
  VerificationBadge,
} from "@/components/Badge";
import { useProgress } from "@/components/ProgressProvider";
import { cx } from "@/lib/cx";
import { requirementGroupName, requirementName } from "@/lib/requirement-copy";
import {
  evaluateRequirements,
  formatRequirementValue,
  requirementSlug,
} from "@/lib/requirements";
import type {
  Requirement,
  RequirementGroup,
  RequirementState,
} from "@/lib/requirements";
import {
  isConfirmed,
  isCrossChecked,
  needsVerificationBadge,
} from "@/lib/types";
import type { VerificationStatus } from "@/lib/types";
import { fill, ui } from "@/lib/ui";

/**
 * The in-game 100% checklist.
 *
 * It reports "N of M requirements met" and a bar per requirement, and never a
 * single blended percentage: how the game weights requirements inside a group
 * is not known, so inventing one would be a guess dressed up as a number.
 */
/**
 * The filter the design audit asked for, on the page it actually meant.
 *
 * The audit's §6 asks the completion tracker for All / Incomplete /
 * Completed / Disputed. Those were added to components/Tracker.tsx, which
 * serves missions, collectibles, activities and the catalogue — but the page
 * a reader calls "the 100% tracker" is this one, and it is a different
 * component that had no filter at all. Checking the deployed site is what
 * surfaced that; the markup had the words "Sources disagree" on it, but from
 * a badge rather than a control.
 *
 * `disputed` means the sources contradict each other, as it does in the
 * other tracker. "Provisional" is not offered for the same reason: nothing
 * here has been confirmed in game, so it would match every row.
 */
type RequirementFilter = "all" | "unmet" | "met" | "disputed";

const FILTER_LABEL: Record<RequirementFilter, string> = {
  all: ui.requirements.showAll,
  unmet: ui.requirements.notMetYet,
  met: ui.requirements.met,
  disputed: ui.requirements.conflictsOnly,
};

/**
 * "5 de 7 disponibles", or just the required amount when there is no spare
 * or no known total. The same rule as `formatRequirementTarget`, in Spanish.
 */
function requirementTarget(requirement: Requirement): string {
  const required = formatRequirementValue(requirement, requirement.required);

  if (
    requirement.totalAvailable !== null &&
    requirement.totalAvailable > requirement.required
  ) {
    return `${required} de ${formatRequirementValue(
      requirement,
      requirement.totalAvailable,
    )} disponibles`;
  }

  return required;
}

function requirementDisagrees(requirement: Requirement): boolean {
  return (requirement.evidence?.conflicts.length ?? 0) > 0;
}

export function Requirements({
  groups,
  requiredMissionIds,
}: {
  groups: RequirementGroup[];
  /** Missions that must all be checked for Story Completion to follow. */
  requiredMissionIds: string[];
}) {
  const { checked, counts } = useProgress();
  const [filter, setFilter] = useState<RequirementFilter>("all");

  const storyComplete = useMemo(
    () =>
      requiredMissionIds.length > 0 &&
      requiredMissionIds.every((id) => checked.has(id)),
    [checked, requiredMissionIds],
  );

  const summary = evaluateRequirements(groups, {
    checked,
    counts,
    storyComplete,
  });

  /** Offered only where it would find something, per the audit. */
  const hasDisputed = useMemo(
    () =>
      summary.groups.some((groupState) =>
        groupState.requirements.some((state) =>
          requirementDisagrees(state.requirement),
        ),
      ),
    [summary.groups],
  );

  /*
   * Filtering drops rows, then drops any group left with none. A group
   * header reading "0 of 4 met" above nothing is a worse answer than the
   * group simply not being there.
   */
  const visibleGroups = useMemo(() => {
    if (filter === "all") return summary.groups;

    return summary.groups
      .map((groupState) => ({
        ...groupState,
        requirements: groupState.requirements.filter((state) => {
          if (filter === "met") return state.met;
          if (filter === "unmet") return !state.met;
          return requirementDisagrees(state.requirement);
        }),
      }))
      .filter((groupState) => groupState.requirements.length > 0);
  }, [summary.groups, filter]);

  if (summary.total === 0) {
    return (
      <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
        {ui.requirements.notPublished}
      </p>
    );
  }

  return (
    <>
      <div className="sticky top-0 z-20 mb-5 border-b border-line bg-bg/95 py-3 backdrop-blur-sm md:top-[var(--header-h)]">
        <div className="flex items-center gap-3">
          <span className="shrink-0 figure text-3xl leading-none font-bold">
            {summary.met}
            <span className="text-muted">/{summary.total}</span>
          </span>

          <div className="min-w-0 flex-1">
            <div
              role="progressbar"
              aria-label={ui.requirements.ariaMet}
              aria-valuemin={0}
              aria-valuemax={summary.total}
              aria-valuenow={summary.met}
              className="h-2 overflow-hidden rounded-full bg-surface-2"
            >
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{
                  width: `${Math.floor((summary.met / summary.total) * 100)}%`,
                }}
              />
            </div>
            <p className="mt-1 text-xs text-muted">
              {ui.requirements.metSuffix}
            </p>
          </div>

          <label className="shrink-0">
            <span className="sr-only">{ui.requirements.filterLabel}</span>
            <select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as RequirementFilter)
              }
              className="row-tap rounded border border-line-strong bg-surface px-2 text-sm"
            >
              {(["all", "unmet", "met"] as const).map((value) => (
                <option key={value} value={value}>
                  {FILTER_LABEL[value]}
                </option>
              ))}
              {hasDisputed ? (
                <option value="disputed">{FILTER_LABEL.disputed}</option>
              ) : null}
            </select>
          </label>
        </div>
      </div>

      {visibleGroups.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
          {filter === "met"
            ? ui.requirements.noneMet
            : filter === "unmet"
              ? ui.requirements.allMet
              : ui.requirements.noConflicts}
        </p>
      ) : null}

      <div className="space-y-6">
        {visibleGroups.map((groupState) => (
          <section
            key={groupState.group.id}
            id={groupState.group.id}
            className="scroll-mt-32 overflow-hidden rounded-lg border border-line bg-surface"
          >
            <header className="border-b border-line px-3 py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h2 className="text-base font-semibold">
                  {requirementGroupName(groupState.group)}
                </h2>
                <span className="text-xs tabular-nums text-muted">
                  {groupState.met} de {groupState.total} cumplidos
                </span>
              </div>

              {groupState.group.blurb ? (
                <p className="mt-1 text-xs text-muted">
                  {groupState.group.blurb}
                </p>
              ) : null}

              {groupState.group.weightPercent !== null ? (
                <p className="mt-1 text-[11px] text-muted/80">
                  Según se ha publicado, vale el{" "}
                  {groupState.group.weightPercent}% del completado del juego
                  {groupState.group.weightEvidence
                    ? groupState.group.weightEvidence.agreement === 1
                      ? " (lo publica 1 fuente)"
                      : ` (lo publican ${groupState.group.weightEvidence.agreement} fuentes)`
                    : ""}
                  . Aquí no se usa para calcular nada.
                </p>
              ) : null}
            </header>

            <ul>
              {groupState.requirements.map((state) => (
                <RequirementRow key={state.requirement.id} state={state} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

function RequirementRow({ state }: { state: RequirementState }) {
  const { requirement, value, met, percent, derived, manuallyOverridden } =
    state;
  const { toggle, setRequirementCount } = useProgress();

  const status = requirement.verification.status as VerificationStatus;

  // Counts are the source of truth for amount-based requirements, so ticking
  // the box fills the amount rather than setting a second, separate flag.
  const onToggle = () => {
    if (requirement.type === "boolean" || derived) {
      toggle(requirement.id, requirementName(requirement));
      return;
    }
    setRequirementCount(requirement.id, met ? 0 : requirement.required);
  };

  return (
    <li className="border-b border-line last:border-b-0">
      <div className="flex items-start gap-3 px-3 py-2.5">
        <input
          type="checkbox"
          checked={met}
          onChange={onToggle}
          disabled={derived && met && !manuallyOverridden}
          style={{ accentColor: "var(--accent)" }}
          className="row-tap mt-0.5 size-5 shrink-0 cursor-pointer disabled:opacity-60"
          aria-label={fill(ui.requirements.markAsMet, {
            name: requirementName(requirement),
          })}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            {/* Each requirement has its own page with the gap, the menu path
                and a counter bound to this same record. */}
            <Link
              href={`/requisitos/${requirementSlug(requirement.id)}`}
              className={cx(
                "text-[15px] leading-snug font-medium hover:text-accent",
                met && "text-muted line-through",
              )}
            >
              {requirementName(requirement)}
            </Link>

            <span className="flex flex-wrap items-center gap-1">
              {needsVerificationBadge(status) ? (
                <VerificationBadge status={status} />
              ) : null}
              {!isConfirmed(status) && isCrossChecked(requirement.evidence) ? (
                <CrossCheckedBadge
                  agreement={requirement.evidence?.agreement ?? 0}
                />
              ) : null}
              {requirement.evidence &&
              requirement.evidence.conflicts.length > 0 ? (
                <ConflictBadge conflicts={requirement.evidence.conflicts} />
              ) : null}
              {derived ? (
                <Badge title={ui.requirements.fromMissionsHint}>
                  {manuallyOverridden
                    ? ui.requirements.setByHand
                    : ui.requirements.fromMissions}
                </Badge>
              ) : null}
            </span>
          </div>

          <p className="mt-0.5 text-xs text-muted">
            Necesitas {requirementTarget(requirement)}
            {requirement.totalAvailable === null &&
            requirement.type !== "boolean"
              ? " · el total disponible no está confirmado"
              : ""}
          </p>

          {requirement.unlockNote ? (
            <p className="mt-1 text-xs text-muted">{requirement.unlockNote}</p>
          ) : null}

          {requirement.type !== "boolean" && !derived ? (
            <AmountInput
              requirement={requirement}
              value={value}
              percent={percent}
              onChange={(next) => setRequirementCount(requirement.id, next)}
            />
          ) : null}
        </div>
      </div>
    </li>
  );
}

function AmountInput({
  requirement,
  value,
  percent,
  onChange,
}: {
  requirement: Requirement;
  value: number;
  percent: number;
  onChange: (next: number) => void;
}) {
  const isCurrency = requirement.type === "currency";
  const step = isCurrency ? 100 : 1;

  return (
    <div className="mt-2">
      <div className="flex items-center gap-2">
        {!isCurrency ? (
          <button
            type="button"
            onClick={() => onChange(value - 1)}
            disabled={value <= 0}
            aria-label={fill(ui.item.oneFewer, { label: requirementName(requirement) })}
            className="row-tap w-9 shrink-0 rounded border border-line text-sm transition-colors hover:bg-surface-2 disabled:opacity-40"
          >
            <span aria-hidden="true">−</span>
          </button>
        ) : null}

        <label className="flex items-center gap-1">
          <span className="sr-only">
            {fill(ui.requirements.amountFor, {
              name: requirementName(requirement),
              required: formatRequirementValue(requirement, requirement.required),
            })}
          </span>
          {isCurrency ? (
            <span aria-hidden="true" className="text-sm text-muted">
              $
            </span>
          ) : null}
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={step}
            value={value}
            onChange={(event) => onChange(Number(event.target.value))}
            className="row-tap w-24 rounded border border-line bg-bg px-1.5 text-center text-[16px] tabular-nums"
          />
        </label>

        {!isCurrency ? (
          <button
            type="button"
            onClick={() => onChange(value + 1)}
            disabled={value >= requirement.required}
            aria-label={fill(ui.item.oneMore, { label: requirementName(requirement) })}
            className="row-tap w-9 shrink-0 rounded border border-line text-sm transition-colors hover:bg-surface-2 disabled:opacity-40"
          >
            <span aria-hidden="true">+</span>
          </button>
        ) : null}

        <span className="text-xs tabular-nums text-muted">
          {formatRequirementValue(requirement, value)} de{" "}
          {formatRequirementValue(requirement, requirement.required)}
        </span>
      </div>

      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-2">
        <div
          className="h-full rounded-full bg-accent"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
