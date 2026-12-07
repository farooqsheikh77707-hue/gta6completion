"use client";

import Link from "next/link";

import { useProgress } from "@/components/ProgressProvider";
import { computeGroupCompletion } from "@/lib/completion";
import type { CompletionGroupInput } from "@/lib/completion";
import { formatCount } from "@/lib/locale";
import { PATHS, PENDING_PATHS } from "@/lib/paths";
import { groupHref } from "@/lib/routes";
import { fill, ui } from "@/lib/ui";

const COPY = ui.journey;

/**
 * The band at the top of the homepage that answers "what do I do now".
 *
 * It replaced `ContinueCard`, which did half the job: a thin link shown only
 * to someone who had already ticked something, and nothing at all to a
 * first-time visitor — so the most prominent slot on the page was empty for
 * everybody arriving from a search.
 *
 * Both states live here rather than in two components, because deciding
 * which to show needs the same computation either way, and a parent cannot
 * tell whether a child that returns null did so for a good reason.
 *
 * What it deliberately does not carry is a percentage. The overall figure is
 * directly below in `Overview`, with the arithmetic that reconciles it to the
 * catalogue total, and a second number up here with less explanation beside
 * it is how a page ends up looking like it disagrees with itself.
 *
 * `places` is passed in rather than imported. The count used to be the
 * literal "4,102" in step two's blurb -- typed in, so it could drift from the
 * dataset, and comma-grouped, which is the English convention and not the
 * Spanish one. The homepage already reads `landmark-summary.json` for the map
 * preview, so handing the figure down means both places on the page cannot
 * disagree, and it keeps the whole summary file out of the client bundle.
 */
export function JourneyPanel({
  allGroups,
  places,
}: {
  allGroups: CompletionGroupInput[];
  places: number;
}) {
  const { ready, lastCategory, checked } = useProgress();

  const group = lastCategory
    ? allGroups.find((candidate) => candidate.id === lastCategory)
    : undefined;

  const result = group ? computeGroupCompletion(group, checked) : null;
  const remaining = result
    ? result.requiredEffectiveTotal - result.requiredCompleted
    : 0;

  const resuming = ready && group && result && remaining > 0;

  return (
    <section className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <h2 className="text-section">
        {resuming ? COPY.continueHeading : COPY.startHeading}
      </h2>

      {resuming ? (
        <>
          <p className="mt-1 text-sm text-muted">
            {fill(COPY.lastWorking, { name: group.name })}
          </p>

          <Link
            href={groupHref(group.kind, group.slug)}
            className="mt-4 flex items-center gap-3 rounded-card border border-accent/40 bg-accent/5 px-4 py-3 transition-colors hover:border-accent/70"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-muted">
                {COPY.pickUp}
              </span>
              <span className="block truncate font-semibold text-ink">
                {group.name}
              </span>
              <span className="block text-xs text-muted tabular-nums">
                {fill(COPY.leftOf, {
                  remaining: formatCount(remaining),
                  total: formatCount(result.requiredEffectiveTotal),
                })}
              </span>
            </span>

            <span aria-hidden="true" className="shrink-0 text-accent">
              →
            </span>
          </Link>
        </>
      ) : (
        <>
          {/*
            Shown before anything is ticked, and to every crawler. Three
            steps rather than three buttons: the question a first-time
            visitor has is not "which link" but "what is this and what do I
            do with it".
          */}
          <p className="mt-1 max-w-2xl text-sm text-muted">{COPY.noSignup}</p>

          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            <Step
              number={1}
              title={COPY.step1Title}
              blurb={COPY.step1Blurb}
              href={PATHS.completion}
              action={COPY.step1Action}
            />
            <Step
              number={2}
              title={COPY.step2Title}
              blurb={fill(COPY.step2Blurb, { places: formatCount(places) })}
              href={PATHS.map}
              action={COPY.step2Action}
            />
            <Step
              number={3}
              title={COPY.step3Title}
              blurb={COPY.step3Blurb}
              href={PENDING_PATHS.howItWorks}
              action={COPY.step3Action}
            />
          </ol>
        </>
      )}

      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Link
          href={PENDING_PATHS.whatNext}
          className="text-accent hover:underline"
        >
          {COPY.whatNext}
        </Link>
        <Link
          href={PENDING_PATHS.stuckAt99}
          className="text-accent hover:underline"
        >
          {COPY.stuck}
        </Link>
      </p>
    </section>
  );
}

function Step({
  number,
  title,
  blurb,
  href,
  action,
}: {
  number: number;
  title: string;
  blurb: string;
  href: string;
  action: string;
}) {
  return (
    <li className="rounded-card border border-line bg-surface-2 p-3">
      <span className="flex size-6 items-center justify-center rounded-full border border-accent/60 font-display text-xs font-semibold text-accent">
        {number}
      </span>
      <span className="mt-2 block font-medium text-ink">{title}</span>
      <span className="mt-1 block text-xs text-muted">{blurb}</span>
      <Link
        href={href}
        className="mt-2 inline-block text-xs font-medium text-accent hover:underline"
      >
        {action} →
      </Link>
    </li>
  );
}
