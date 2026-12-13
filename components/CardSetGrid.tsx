"use client";

import Link from "next/link";
import { useMemo } from "react";

import { cardTypeLabel } from "@/components/SetSizeChart";
import { useCardProgress } from "@/components/useCardProgress";
import { cardKey, countFound } from "@/lib/card-progress";
import { corroborationPercent, setEffort } from "@/lib/cards";
import { cardSetPath } from "@/lib/paths";
import type { CardSet } from "@/lib/types";
import { fill, ui } from "@/lib/ui";

const COPY = ui.cards.grid;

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
        <h2 className="text-section">
          {fill(COPY.allSets, { count: String(sets.length) })}
        </h2>
        <p className="text-sm text-muted tabular-nums" aria-live="polite">
          {ready ? (
            fill(COPY.progress, {
              finished: String(finishedSets),
              required: String(required),
              found: String(foundCards),
              total: String(totalCards),
            })
          ) : (
            <span className="opacity-0">{COPY.loading}</span>
          )}
        </p>
      </div>

      {/* One finished set is worth saying out loud: it is the unit the game
          actually counts, and three of them is a trophy. */}
      {ready && finishedSets > 0 ? (
        <p className="mt-2 text-sm text-muted">
          {/* The trophy keeps its published English name: PlayStation's
              Spanish trophy names are not something we have seen. */}
          {finishedSets >= required
            ? fill(COPY.requirementMet, { required: String(required) })
            : fill(COPY.moreForRequirement, {
                count: String(required - finishedSets),
              })}
          {finishedSets >= 3
            ? COPY.deckEarned
            : fill(COPY.moreForDeck, { count: String(3 - finishedSets) })}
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
                href={cardSetPath(set.slug)}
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
                  {/* set.type comes from the content files in English,
                      where validators compare it, so it is translated here;
                      the fallback is ours. */}
                  {set.type ? cardTypeLabel(set.type) : COPY.typeFallback} ·{" "}
                  {fill(COPY.areas, { count: String(effort.regions) })} ·{" "}
                  {fill(COPY.corroborated, {
                    percent: String(corroborationPercent(effort)),
                  })}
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
                    <span>
                      {fill(COPY.needClimbing, {
                        count: String(effort.access.climb),
                      })}
                    </span>
                  ) : null}
                  {effort.access.boat_or_islands > 0 ? (
                    <span>
                      {fill(COPY.needBoat, {
                        count: String(effort.access.boat_or_islands),
                      })}
                    </span>
                  ) : null}
                  {effort.access.safe > 0 ? (
                    <span>
                      {fill(COPY.inSafes, {
                        count: String(effort.access.safe),
                      })}
                    </span>
                  ) : null}
                  {effort.missable > 0 ? (
                    <span className="text-accent">
                      {fill(COPY.canBeMissed, {
                        count: String(effort.missable),
                      })}
                    </span>
                  ) : null}
                  {effort.agreement.conflict > 0 ? (
                    <span>
                      {fill(COPY.disputed, {
                        count: String(effort.agreement.conflict),
                      })}
                    </span>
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
