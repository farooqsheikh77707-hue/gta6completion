"use client";

import Link from "next/link";
import { useMemo } from "react";

import { useCardProgress } from "@/components/useCardProgress";
import { cardKey, countFound } from "@/lib/card-progress";
import { corroborationPercent, setEffort } from "@/lib/cards";
import type { CardSet } from "@/lib/types";

/**
 * The eighteen sets, each with how far through it you are.
 *
 * The figures beside each set are the ones that decide a route: how many cards,
 * how many areas they are spread over, how many need climbing to or a boat.
 * They are shown as counts rather than rolled into a difficulty score, because
 * whether a rooftop is worse than a boat trip is the reader's call and not
 * ours — the same reasoning as lib/cards.ts.
 */
export function CardSetGrid({
  sets,
  required,
}: {
  sets: readonly CardSet[];
  /** Sets needed for 100%, so the page can say what finishing one is worth. */
  required: number;
}) {
  const { progress, ready } = useCardProgress();

  const rows = useMemo(
    () =>
      sets.map((set) => ({
        set,
        effort: setEffort(set),
        keys: set.cards.map((card) => cardKey(set.slug, card.slug)),
      })),
    [sets],
  );

  const finishedSets = ready
    ? rows.filter(({ keys }) => countFound(progress, keys) === keys.length)
        .length
    : 0;

  const foundCards = ready
    ? rows.reduce((n, { keys }) => n + countFound(progress, keys), 0)
    : 0;

  const totalCards = rows.reduce((n, { keys }) => n + keys.length, 0);

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-section font-bold tracking-tight">
          All {sets.length} sets
        </h2>
        <p className="text-sm text-muted tabular-nums" aria-live="polite">
          {ready ? (
            <>
              <span className="font-semibold text-ink">{finishedSets}</span> of{" "}
              {required} sets finished · {foundCards} of {totalCards} cards
              ticked
            </>
          ) : (
            <span className="opacity-0">loading</span>
          )}
        </p>
      </div>

      {/* One finished set is worth saying out loud: it is the unit the game
          actually counts, and three of them is a trophy. */}
      {ready && finishedSets > 0 ? (
        <p className="mt-2 text-sm text-muted">
          {finishedSets >= required
            ? `That is all ${required} sets the 100% requirement asks for.`
            : `${required - finishedSets} more and the card-sets requirement is met.`}
          {finishedSets >= 3
            ? " Three finished sets also earns Don't Touch My Deck."
            : ` ${3 - finishedSets} more earns Don't Touch My Deck.`}
        </p>
      ) : null}

      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {rows.map(({ set, effort, keys }) => {
          const found = ready ? countFound(progress, keys) : 0;
          const complete = ready && found === keys.length;
          const percent = keys.length === 0 ? 0 : (found / keys.length) * 100;

          return (
            <li key={set.slug}>
              <Link
                href={`/cards/${set.slug}`}
                className={`block h-full rounded-card border bg-surface p-4 transition-colors hover:border-accent ${
                  complete ? "border-accent/50" : "border-line"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium text-ink">{set.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted">
                    {ready ? `${found}/` : ""}
                    {set.cards.length}
                  </span>
                </div>

                <p className="mt-0.5 text-xs text-muted">
                  {set.type ?? "Cards"} · {effort.regions} areas ·{" "}
                  {corroborationPercent(effort)}% backed by two or more guides
                </p>

                {/*
                  The bar is decoration on top of the count above it, so it is
                  hidden from assistive technology rather than given a label
                  that would read the same number twice.
                */}
                <div
                  aria-hidden="true"
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2"
                >
                  <div
                    className="h-full rounded-full bg-accent transition-[width]"
                    style={{ width: `${percent}%` }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
                  {effort.access.climb > 0 ? (
                    <span>{effort.access.climb} need climbing</span>
                  ) : null}
                  {effort.access.boat_or_islands > 0 ? (
                    <span>{effort.access.boat_or_islands} need a boat</span>
                  ) : null}
                  {effort.access.safe > 0 ? (
                    <span>{effort.access.safe} in safes</span>
                  ) : null}
                  {effort.missable > 0 ? (
                    <span className="text-accent">
                      {effort.missable} can be missed
                    </span>
                  ) : null}
                  {effort.agreement.conflict > 0 ? (
                    <span>{effort.agreement.conflict} disputed</span>
                  ) : null}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
