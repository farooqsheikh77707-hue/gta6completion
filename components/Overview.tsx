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
  const { checked, ready } = useProgress();

  const overall = computeCompletion(allGroups, checked);

  return (
    <>
      <section className="rounded-lg border border-line bg-surface p-4">
        <div className="flex items-center gap-4">
          <span className="w-24 shrink-0 text-5xl leading-none font-bold tabular-nums">
            {ready ? `${overall.percent}%` : "—"}
          </span>

          <div className="min-w-0 flex-1">
            <div
              role="progressbar"
              aria-label="Overall completion of known items"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={ready ? overall.percent : undefined}
              className="h-2.5 overflow-hidden rounded-full bg-surface-2"
            >
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{ width: ready ? `${overall.percent}%` : "0%" }}
              />
            </div>

            <p className="mt-2 text-sm text-muted">
              {ready
                ? `${overall.requiredCompleted} of ${overall.requiredEffectiveTotal} known required items`
                : "Reading your saved progress…"}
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
            Optional: {ready ? overall.optionalCompleted : "—"} of{" "}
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
                    {ready ? `${result.percent}%` : "—"}
                  </span>
                </div>

                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: ready ? `${result.percent}%` : "0%" }}
                  />
                </div>

                <p className="mt-2 text-xs text-muted">
                  {result.requiredEffectiveTotal === 0
                    ? "Nothing confirmed yet — being mapped"
                    : ready
                      ? `${remaining} left of ${result.requiredEffectiveTotal}`
                      : `${result.requiredEffectiveTotal} required items`}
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
