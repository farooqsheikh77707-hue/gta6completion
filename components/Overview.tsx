"use client";

import Link from "next/link";

import { Badge } from "@/components/Badge";
import { useProgress } from "@/components/ProgressProvider";
import {
  COMPLETION_LABEL_TEXT,
  computeCompletion,
} from "@/lib/completion";
import type { CompletionGroupInput } from "@/lib/completion";

export type OverviewCard = {
  href: string;
  title: string;
  /** Which groups roll up into this card. */
  groupIds: string[];
  note?: string;
};

/**
 * Home page: the overall percentage plus one card per section, each using the
 * same engine and the same denominators as its own page.
 */
export function Overview({
  allGroups,
  cards,
}: {
  allGroups: CompletionGroupInput[];
  cards: OverviewCard[];
}) {
  const { checked } = useProgress();

  const overall = computeCompletion(allGroups, checked);

  return (
    <>
      <section className="rounded-lg border border-line bg-surface p-4">
        <div className="flex items-center gap-4">
          {/* Real totals, not gated on storage: a crawler and a first-time
              visitor both see the true "0% of N" rather than a placeholder. */}
          <span className="w-24 shrink-0 text-5xl leading-none font-bold tabular-nums">
            {overall.percent}%
          </span>

          <div className="min-w-0 flex-1">
            <div
              role="progressbar"
              aria-label="Overall completion of known items"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={overall.percent}
              className="h-2.5 overflow-hidden rounded-full bg-surface-2"
            >
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{ width: `${overall.percent}%` }}
              />
            </div>

            {/*
             * This meter sits under the three system cards and used to read
             * "0 of 91 known required items" with nothing saying which of the
             * three it was. A visitor reads the biggest number on the page as
             * the headline, so an unlabelled 91 right below a card saying 35
             * looks like a contradiction. It is the Atlas catalogue, and it
             * now says so.
             */}
            <p className="mt-2 text-sm text-muted">
              {overall.requiredCompleted} of {overall.requiredEffectiveTotal}{" "}
              items in the Atlas catalogue
            </p>
            <p className="mt-0.5 text-xs text-muted">
              This is our own catalogue, not the game&apos;s 35-requirement
              checklist.{" "}
              <Link
                href="/true-completion"
                className="underline hover:text-ink"
              >
                Why there are two numbers
              </Link>
              .
            </p>

            <div className="mt-2">
              <Badge
                tone={
                  overall.label === "verified-100"
                    ? "accent"
                    : overall.label === "requirements-confirmed"
                      ? "neutral"
                      : "warn"
                }
              >
                {COMPLETION_LABEL_TEXT[overall.label]}
              </Badge>
            </div>
          </div>
        </div>

        {overall.provisional && overall.provisionalReasons.length > 0 ? (
          <details className="mt-3 text-xs">
            <summary className="row-tap flex cursor-pointer items-center text-muted">
              Why this number is provisional
            </summary>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted">
              {overall.provisionalReasons.slice(0, 12).map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </details>
        ) : null}

        {overall.optionalEffectiveTotal > 0 ? (
          <p className="mt-3 text-sm text-muted">
            Optional: {overall.optionalCompleted} of{" "}
            {overall.optionalEffectiveTotal}{" "}
            <span className="text-muted/70">
              — never added to the main percentage
            </span>
          </p>
        ) : null}
      </section>

      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {cards.map((card) => {
          const members = allGroups.filter((group) =>
            card.groupIds.includes(group.id),
          );
          const result = computeCompletion(members, checked);
          const remaining =
            result.requiredEffectiveTotal - result.requiredCompleted;

          return (
            <li key={card.href}>
              <Link
                href={card.href}
                className="block h-full rounded-lg border border-line bg-surface p-3 transition-colors hover:border-accent/50"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{card.title}</span>
                  <span className="text-sm tabular-nums text-muted">
                    {result.percent}%
                  </span>
                </div>

                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${result.percent}%` }}
                  />
                </div>

                <p className="mt-2 text-xs text-muted">
                  {result.requiredEffectiveTotal === 0
                    ? "Nothing confirmed yet — being mapped"
                    : `${remaining} left of ${result.requiredEffectiveTotal}`}
                </p>

                {card.note ? (
                  <p className="mt-1 text-[11px] text-muted/70">{card.note}</p>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
