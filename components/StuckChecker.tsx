"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useProgress } from "@/components/ProgressProvider";
import { cx } from "@/lib/cx";
import {
  evaluateRequirements,
  requirementSlug,
} from "@/lib/requirements";
import type { RequirementGroup } from "@/lib/requirements";

/**
 * "Stuck at 99%?" — the gap finder.
 *
 * GTA 6 is console-only, so the save-file checkers that answered this for
 * earlier GTA games have no equivalent. This does the same job with the
 * numbers the player can read off their own menus.
 *
 * It never claims to read a save file. It works from what you type in, or
 * from what you have already tracked here, and it says which of the two it
 * is using.
 */
export function StuckChecker({
  groups,
  requiredMissionIds,
}: {
  groups: RequirementGroup[];
  requiredMissionIds: string[];
}) {
  const { counts, checked, ready } = useProgress();
  const [entered, setEntered] = useState<Record<string, number>>({});
  const [useTracker, setUseTracker] = useState(true);

  const storyComplete =
    requiredMissionIds.length > 0 &&
    requiredMissionIds.every((id) => checked.has(id));

  const summary = useMemo(
    () =>
      evaluateRequirements(groups, {
        // Either source is legitimate; mixing them silently would not be, so
        // the toggle says which one is in play.
        checked: useTracker ? checked : new Set<string>(),
        counts: useTracker ? counts : entered,
        storyComplete: useTracker ? storyComplete : false,
      }),
    [groups, useTracker, checked, counts, entered, storyComplete],
  );

  const unmet = summary.groups
    .flatMap((group) => group.requirements)
    .filter((state) => !state.met);

  const allRequirements = groups
    .flatMap((group) => group.requirements)
    .filter((requirement) => requirement.status === "active");

  const format = (requirement: { type: string }, value: number) =>
    requirement.type === "currency"
      ? `$${value.toLocaleString("en-US")}`
      : String(value);

  return (
    <div>
      <fieldset className="rounded-lg border border-line bg-surface p-3 text-sm">
        <legend className="px-1 text-xs text-muted/70 uppercase">
          Where the numbers come from
        </legend>

        <div className="flex flex-wrap gap-4">
          {(
            [
              ["tracker", "What I have tracked here"],
              ["typed", "I will type my counts in"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="row-tap flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="source"
                checked={useTracker === (value === "tracker")}
                onChange={() => setUseTracker(value === "tracker")}
                style={{ accentColor: "var(--accent)" }}
                className="size-4 cursor-pointer"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {!useTracker ? (
        <section className="mt-4">
          <h2 className="text-base font-semibold">Your counts</h2>
          <p className="mt-1 text-xs text-muted">
            Read these off your own in-game menus. Anything you leave blank
            counts as zero. Nothing here is saved or sent anywhere.
          </p>

          <ul className="mt-2 divide-y divide-line rounded-lg border border-line bg-surface">
            {allRequirements.map((requirement) => (
              <li
                key={requirement.id}
                className="flex items-center gap-3 px-3 py-2"
              >
                <label className="min-w-0 flex-1 text-sm" htmlFor={`in-${requirement.id}`}>
                  {requirement.name}
                  <span className="ml-1.5 text-xs text-muted">
                    needs {format(requirement, requirement.required)}
                  </span>
                </label>
                <input
                  id={`in-${requirement.id}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="0"
                  value={entered[requirement.id] ?? ""}
                  onChange={(event) =>
                    setEntered((current) => ({
                      ...current,
                      [requirement.id]: Math.max(
                        0,
                        Math.floor(Number(event.target.value) || 0),
                      ),
                    }))
                  }
                  className="w-24 shrink-0 rounded border border-line bg-surface-2/40 px-2 py-1 text-center text-[16px] tabular-nums outline-none focus:border-accent/60"
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-6">
        <h2 className="text-base font-semibold">
          {ready || !useTracker
            ? `${summary.met} of ${summary.total} requirements met`
            : "Reading your progress…"}
        </h2>

        {unmet.length === 0 && (ready || !useTracker) ? (
          <p className="mt-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-6 text-center text-sm">
            Every requirement on this list is met. If the game still has not
            given you 100%, the gap is in something we have not published —
            tell us what, and we will look into it.
          </p>
        ) : null}

        {unmet.length > 0 ? (
          <>
            <p className="mt-1 text-xs text-muted">
              Largest gap first.
            </p>
            <ul className="mt-2 divide-y divide-line rounded-lg border border-line bg-surface">
              {[...unmet]
                .sort(
                  (a, b) =>
                    b.requirement.required -
                    b.value -
                    (a.requirement.required - a.value),
                )
                .map((state) => {
                  const gap = state.requirement.required - state.value;

                  return (
                    <li key={state.requirement.id}>
                      <Link
                        href={`/requirements/${requirementSlug(state.requirement.id)}`}
                        className="row-tap flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm">
                            {state.requirement.name}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted">
                            {state.requirement.derivedFrom === "missions"
                              ? "Finish the story missions"
                              : `${format(state.requirement, state.value)} of ${format(state.requirement, state.requirement.required)}`}
                          </span>
                        </span>

                        <span
                          className={cx(
                            "shrink-0 text-sm font-medium tabular-nums",
                            gap > 0 ? "text-warn" : "text-muted",
                          )}
                        >
                          {state.requirement.type === "boolean" ||
                          state.requirement.derivedFrom === "missions"
                            ? "not met"
                            : `${format(state.requirement, gap)} short`}
                        </span>
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </>
        ) : null}
      </section>

      <p className="mt-4 text-xs text-muted">
        This cannot read your save file — GTA 6 is console-only and there is no
        way to. It compares the numbers you give it against the{" "}
        {summary.total} requirements we publish, each of which is labelled with
        how well evidenced it is.
      </p>
    </div>
  );
}
