"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Badge } from "@/components/Badge";
import { useProgress } from "@/components/ProgressProvider";
import { cx } from "@/lib/cx";
import { isSpoilerHidden } from "@/lib/item-label";
import type { MissableClaim } from "@/lib/missables";
import { EMPTY_CONTEXT, planNextActions } from "@/lib/planner";
import type { PlannerContext, PlannerGoal, SuggestionKind } from "@/lib/planner";
import type { RequirementGroup } from "@/lib/requirements";
import type { TrackedGroup } from "@/lib/types";

/**
 * "What next" — the planner UI.
 *
 * Context is typed in, never inferred: GTA 6 is console-only, so there is no
 * save file to read and the site must not imply otherwise. Progress comes
 * from the active playthrough, so advice follows whichever run you are on.
 */

const KIND_LABEL: Record<SuggestionKind, string> = {
  missable: "Could be lost",
  story: "Story",
  requirement: "Official 100%",
  unfinished: "Already started",
};

const GOALS: { value: PlannerGoal; label: string }[] = [
  { value: "official-100", label: "Official 100%" },
  { value: "trophies", label: "Trophies" },
  { value: "everything", label: "Everything" },
];

export function Planner({
  requirementGroups,
  missionChapters,
  otherGroups,
  missables,
  requiredMissionIds,
}: {
  requirementGroups: RequirementGroup[];
  missionChapters: TrackedGroup[];
  otherGroups: TrackedGroup[];
  missables: MissableClaim[];
  requiredMissionIds: string[];
}) {
  const { checked, counts, settings, ready } = useProgress();
  const [context, setContext] = useState<PlannerContext>(EMPTY_CONTEXT);

  const { suggestions, limits } = useMemo(
    () =>
      planNextActions({
        context,
        checked,
        counts,
        requirementGroups,
        missionChapters,
        otherGroups,
        missables,
        requiredMissionIds,
      }),
    [
      context,
      checked,
      counts,
      requirementGroups,
      missionChapters,
      otherGroups,
      missables,
      requiredMissionIds,
    ],
  );

  const toggleGoal = (goal: PlannerGoal) =>
    setContext((current) => ({
      ...current,
      goals: current.goals.includes(goal)
        ? current.goals.filter((entry) => entry !== goal)
        : [...current.goals, goal],
    }));

  return (
    <div>
      <div className="rounded-lg border border-line bg-surface p-3">
        <p className="text-xs text-muted">
          Tell it where you are. Nothing is read from your console — GTA 6 has
          no save export, so this works from what you type plus what you have
          ticked off here.
        </p>

        <Row label="Chapter">
          <Chip
            active={context.chapter === null}
            onClick={() => setContext((c) => ({ ...c, chapter: null }))}
          >
            Not sure
          </Chip>
          {missionChapters.map((chapter) => (
            <Chip
              key={chapter.id}
              active={context.chapter === chapter.id}
              onClick={() =>
                setContext((c) => ({ ...c, chapter: chapter.id }))
              }
            >
              {chapter.name}
            </Chip>
          ))}
        </Row>

        <Row label="Playing as">
          <Chip
            active={context.character === null}
            onClick={() => setContext((c) => ({ ...c, character: null }))}
          >
            Either
          </Chip>
          {(["jason", "lucia"] as const).map((who) => (
            <Chip
              key={who}
              active={context.character === who}
              onClick={() => setContext((c) => ({ ...c, character: who }))}
            >
              {who === "jason" ? "Jason" : "Lucia"}
            </Chip>
          ))}
        </Row>

        <Row label="Chasing">
          {GOALS.map((goal) => (
            <Chip
              key={goal.value}
              active={context.goals.includes(goal.value)}
              onClick={() => toggleGoal(goal.value)}
            >
              {goal.label}
            </Chip>
          ))}
        </Row>
      </div>

      <section className="mt-5">
        <h2 className="text-base font-semibold">
          {!ready
            ? "Reading your progress…"
            : suggestions.length > 0
              ? "Do these next"
              : "Nothing to suggest"}
        </h2>

        {ready && suggestions.length === 0 ? (
          <p className="mt-2 rounded-lg border border-line bg-surface px-3 py-6 text-center text-sm text-muted">
            {context.goals.length === 0
              ? "Pick at least one thing you are chasing."
              : "Everything the planner can see is either done or not yet published. Try selecting a chapter, or widen what you are chasing."}
          </p>
        ) : null}

        {suggestions.length > 0 ? (
          <ol className="mt-2 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {suggestions.map((suggestion, index) => {
              // A spoiler title stays hidden here too: a recommendation is no
              // reason to reveal a mission name someone chose not to see.
              const hidden = isSpoilerHidden(
                suggestion.spoiler,
                settings.spoilers,
                checked.has(suggestion.id),
              );

              return (
                <li key={suggestion.id}>
                  <Link
                    href={suggestion.href}
                    className="row-tap flex items-start gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2"
                  >
                    <span className="w-5 shrink-0 pt-0.5 text-right text-sm tabular-nums text-muted/70">
                      {index + 1}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span
                          className={cx(
                            "text-[15px] leading-snug font-medium",
                            hidden && "text-muted italic",
                          )}
                        >
                          {hidden ? "Hidden by spoiler-free mode" : suggestion.title}
                        </span>
                        <Badge
                          tone={
                            suggestion.kind === "missable" ? "warn" : "neutral"
                          }
                        >
                          {KIND_LABEL[suggestion.kind]}
                        </Badge>
                      </span>

                      {/* Always shown: a recommendation you cannot interrogate
                          is just an opinion. */}
                      <span className="mt-0.5 block text-xs text-muted">
                        {suggestion.reason}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : null}
      </section>

      {limits.length > 0 ? (
        <section className="mt-6 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm">
          <h2 className="text-base font-semibold">
            What this cannot work out yet
          </h2>
          <p className="mt-1 text-xs text-muted">
            Listed rather than quietly skipped, so you know what the advice is
            and is not based on.
          </p>
          <dl className="mt-2 space-y-1.5 text-xs">
            {limits.map((limit) => (
              <div key={limit.tier}>
                <dt className="font-medium">{limit.tier}</dt>
                <dd className="text-muted">{limit.reason}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
    </div>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <legend className="sr-only">{label}</legend>
      <span className="w-20 shrink-0 text-[11px] text-muted/70 uppercase">
        {label}
      </span>
      {children}
    </fieldset>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
        active
          ? "border-accent/60 bg-accent/10 text-ink"
          : "border-line text-muted hover:bg-surface-2 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
