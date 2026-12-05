"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useProgress } from "@/components/ProgressProvider";
import { cx } from "@/lib/cx";
import { evaluateRequirements } from "@/lib/requirements";
import type { RequirementGroup } from "@/lib/requirements";
import {
  DEMAND_HELP,
  DEMAND_LABEL,
  stepRank,
  stepState,
} from "@/lib/trophy-roadmap";
import type { RoadmapRow, StepState } from "@/lib/trophy-roadmap";

/**
 * "Show me what I need to do for the platinum."
 *
 * The one answer a trophy guide cannot give. A guide can tell everybody the
 * same roadmap; this reads your own tracker — mission ticks, the 35 official
 * requirement counts, Strangers & Freaks strands — and says what is left for
 * each of the 55.
 *
 * Three rules it does not break:
 *
 *   - no difficulty rating and no time estimate, because no source we hold
 *     states either and those are the two numbers somebody would plan around;
 *   - hidden trophies stay hidden. Spoiler-free mode is the default and 28 of
 *     the 55 are story beats, so they are counted here and never named until
 *     the reader asks;
 *   - nothing is called missable because an activity can expire. That warning
 *     comes from a claim about the trophy or its mission, or not at all.
 */
export function PlatinumRoadmap({
  rows,
  requirementGroups,
  requiredMissionIds,
}: {
  rows: RoadmapRow[];
  requirementGroups: readonly RequirementGroup[];
  requiredMissionIds: readonly string[];
}) {
  const { checked, counts, settings, ready } = useProgress();
  const [showEarned, setShowEarned] = useState(false);

  const otherTrophyIds = useMemo(
    () => rows.filter((row) => row.tier !== "platinum").map((row) => row.trophyId),
    [rows],
  );

  const steps = useMemo(() => {
    const storyComplete =
      requiredMissionIds.length > 0 &&
      requiredMissionIds.every((id) => checked.has(id));

    const summary = evaluateRequirements(requirementGroups, {
      checked,
      counts,
      storyComplete,
    });

    const progress = {
      checked,
      counts,
      storyComplete,
      requirementsMet: summary.met,
      requirementsTotal: summary.total,
    };

    return rows
      .map((row) => ({
        row,
        state: stepState(row.trophyId, row.spec, progress, {
          otherTrophyIds,
          unfollowedWhy: row.why ?? undefined,
        }),
      }))
      .sort(
        (a, b) =>
          stepRank({ ...a.state, kind: a.row.spec.kind }) -
            stepRank({ ...b.state, kind: b.row.spec.kind }) ||
          (b.state.percent ?? -1) - (a.state.percent ?? -1) ||
          a.row.name.localeCompare(b.row.name),
      );
  }, [rows, checked, counts, requirementGroups, requiredMissionIds, otherTrophyIds]);

  if (!ready) {
    // Fixed height, so the trophy list below does not jump when storage lands.
    return (
      <section className="mt-6 h-[196px] rounded-lg border border-line bg-surface" />
    );
  }

  const earned = steps.filter((step) => step.state.earned);
  const outstanding = steps.filter((step) => !step.state.earned);

  // Spoiler-free mode is on by default, so the roadmap counts hidden trophies
  // rather than listing them. Naming them here would undo the whole point of
  // the list below keeping them covered.
  const concealed = settings.spoilers
    ? outstanding.filter((step) => step.row.hidden)
    : [];
  const listed = settings.spoilers
    ? outstanding.filter((step) => !step.row.hidden)
    : outstanding;

  const demandCount = (demand: string) =>
    outstanding.filter((step) => step.row.demand === demand).length;

  const freeWith100 = demandCount("free-with-100");
  const beyond100 = demandCount("beyond-100");
  const unfollowed = outstanding.filter((step) => step.state.unfollowed).length;

  const percent = Math.floor((earned.length / steps.length) * 100);

  const buckets: { heading: string; blurb: string; steps: typeof listed }[] = [
    {
      heading: "Already under way",
      blurb: "You have made a start on these, so they are the cheapest to finish.",
      steps: listed.filter(
        (step) => (step.state.percent ?? 0) > 0 && !step.state.unfollowed,
      ),
    },
    {
      heading: "Not started",
      blurb: "Tracked, but nothing ticked toward them yet.",
      steps: listed.filter(
        (step) => step.state.percent === 0 && !step.state.unfollowed,
      ),
    },
    {
      heading: "Nothing to count",
      blurb:
        "One-off feats and trophies no source explains. You will know when you have done them; we cannot follow them for you.",
      steps: listed.filter((step) => step.state.unfollowed),
    },
  ];

  return (
    <section
      id="platinum-roadmap"
      className="mt-6 scroll-mt-32 rounded-lg border border-line-strong bg-surface-2 p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-base font-semibold text-ink">
          What you need for the platinum
        </h2>
        <p className="text-sm tabular-nums text-muted" aria-live="polite">
          <span className="font-semibold text-ink">{earned.length}</span> of{" "}
          {steps.length} earned
          {earned.length > 0 ? ` · ${percent}%` : ""}
        </p>
      </div>

      <div
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      {outstanding.length === 0 ? (
        <p className="mt-3 text-sm text-ink">
          That is all 55. Nothing left to do for the platinum.
        </p>
      ) : (
        <>
          <p className="mt-3 text-sm text-muted">
            {outstanding.length} to go. This reads your own tracker — your
            mission ticks and the counts you have entered on the{" "}
            <Link
              href="/gta-6-100-percent-completion"
              className="text-accent hover:underline"
            >
              100% checklist
            </Link>{" "}
            — so it is your roadmap rather than a general one.
          </p>

          {/* The thing a trophy guide cannot tell you, because it does not
              track the official checklist alongside the trophy list. */}
          <dl className="mt-3 grid gap-2 sm:grid-cols-3">
            <Stat
              value={freeWith100}
              label="arrive on the way to 100%"
              help={DEMAND_HELP["free-with-100"]}
            />
            <Stat
              value={beyond100}
              label="ask for more than 100% does"
              help={DEMAND_HELP["beyond-100"]}
            />
            <Stat
              value={unfollowed}
              label="nothing here can follow"
              help="A one-off feat, or a trophy no source explains. Counted so the roadmap does not look more complete than it is."
            />
          </dl>
        </>
      )}

      {concealed.length > 0 ? (
        <p className="mt-4 rounded-card border border-line bg-surface px-3 py-2 text-xs text-muted">
          <span className="font-semibold text-ink">
            {concealed.length} hidden{" "}
            {concealed.length === 1 ? "trophy is" : "trophies are"} not listed
            here.
          </span>{" "}
          Nearly all are story beats, so spoiler-free mode keeps them out of
          this roadmap. They are still counted above. Reveal them one at a time
          on the list below, or turn spoiler protection off in the controls.
        </p>
      ) : null}

      {buckets.map((bucket) =>
        bucket.steps.length === 0 ? null : (
          <div key={bucket.heading} className="mt-5">
            <h3 className="text-sm font-semibold text-ink">
              {bucket.heading}{" "}
              <span className="font-normal text-muted tabular-nums">
                ({bucket.steps.length})
              </span>
            </h3>
            <p className="mt-0.5 text-xs text-muted">{bucket.blurb}</p>
            <ul className="mt-2 space-y-2">
              {bucket.steps.map((step) => (
                <RoadmapCard
                  key={step.row.trophyId}
                  row={step.row}
                  state={step.state}
                />
              ))}
            </ul>
          </div>
        ),
      )}

      {earned.length > 0 ? (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => setShowEarned((value) => !value)}
            aria-expanded={showEarned}
            className="text-xs font-medium text-accent underline hover:text-ink"
          >
            {showEarned ? "Hide" : "Show"} the {earned.length} already earned
          </button>
          {showEarned ? (
            <ul className="mt-2 space-y-2">
              {earned.map((step) => (
                <RoadmapCard
                  key={step.row.trophyId}
                  row={step.row}
                  state={step.state}
                  concealName={settings.spoilers && step.row.hidden}
                />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <p className="mt-4 text-xs text-muted">
        No difficulty ratings and no time estimates here, because no source we
        hold states either for any trophy — and those are exactly the two
        numbers somebody would plan a week around.{" "}
        <Link href="/how-it-works" className="text-accent hover:underline">
          How we decide what to publish
        </Link>
        .
      </p>
    </section>
  );
}

function Stat({
  value,
  label,
  help,
}: {
  value: number;
  label: string;
  help: string;
}) {
  return (
    <div className="rounded-card border border-line bg-surface p-3">
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="text-xl font-bold tabular-nums text-ink">{value}</span>
        <span className="mt-0.5 block text-xs text-muted">{label}</span>
        <span className="mt-1 block text-[11px] leading-snug text-muted/80">
          {help}
        </span>
      </dd>
    </div>
  );
}

function RoadmapCard({
  row,
  state,
  concealName = false,
}: {
  row: RoadmapRow;
  state: StepState;
  concealName?: boolean;
}) {
  return (
    <li className="rounded-card border border-line bg-surface p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-sm font-medium text-ink">
          {concealName ? "Hidden trophy" : row.name}
        </span>
        <span className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {row.demand ? (
            <span
              title={DEMAND_HELP[row.demand]}
              className={cx(
                "inline-flex rounded border px-1.5 py-0.5",
                row.demand === "beyond-100"
                  ? "border-warn/40 text-warn"
                  : "border-line text-muted",
              )}
            >
              {DEMAND_LABEL[row.demand]}
            </span>
          ) : null}
          {state.percent !== null && !state.earned ? (
            <span className="tabular-nums text-muted">{state.percent}%</span>
          ) : null}
          {state.earned ? (
            <span className="inline-flex rounded border border-accent/40 px-1.5 py-0.5 text-accent">
              Earned
            </span>
          ) : null}
        </span>
      </div>

      {concealName ? null : (
        <>
          {row.requirement ? (
            <p className="mt-1 text-xs text-muted">{row.requirement}</p>
          ) : null}

          {state.outstanding ? (
            <p className="mt-1.5 text-xs font-medium text-ink">
              {state.outstanding}
            </p>
          ) : null}

          {/* The trophy's ask against the checklist's, side by side, so a
              reader can check our reading of both rather than take it. */}
          {row.dependsOn && row.ask ? (
            <p className="mt-1.5 text-[11px] text-muted">
              Counted through{" "}
              <span className="text-ink">{row.dependsOn}</span> · trophy asks{" "}
              <span className="text-ink">{row.ask}</span>
              {row.hundredAsk ? (
                <>
                  {" "}
                  · 100% asks <span className="text-ink">{row.hundredAsk}</span>
                </>
              ) : null}
            </p>
          ) : null}

          {row.caveat ? (
            <p className="mt-1.5 text-[11px] text-muted/90">
              <span className="font-semibold text-ink">Careful: </span>
              {row.caveat}
            </p>
          ) : null}

          {row.risk ? (
            <p
              className={cx(
                "mt-1.5 text-[11px]",
                row.risk.level === "permanent" ? "text-warn" : "text-muted/90",
              )}
            >
              <span className="font-semibold">
                {row.risk.level === "permanent"
                  ? "Can be missed: "
                  : row.risk.level === "disputed"
                    ? "Sources disagree: "
                    : "Warned about, but not missable: "}
              </span>
              {row.risk.note}
            </p>
          ) : null}

          {(row.where ?? row.category) ? (
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {row.where ? (
                <Link
                  href={row.where.href}
                  className="font-medium text-accent hover:underline"
                >
                  {row.where.label} →
                </Link>
              ) : null}
              {row.category ? (
                <Link
                  href={row.category.href}
                  className="text-accent hover:underline"
                >
                  {row.category.label} →
                </Link>
              ) : null}
            </p>
          ) : null}
        </>
      )}
    </li>
  );
}
