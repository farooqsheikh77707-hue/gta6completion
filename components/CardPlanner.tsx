import Link from "next/link";

import { skipPlan } from "@/lib/cards";
import type { SetEffort } from "@/lib/cards";
import type { CardSet } from "@/lib/types";

/**
 * Which sets you cannot avoid, which you can drop, and what that saves.
 *
 * This is the planning the other card pages do not do. They list 480 cards;
 * none of them answers the only question that changes what a player does
 * first, which is "which of these can I ignore".
 *
 * The answer is not "skip the three biggest", which is what the arithmetic
 * looks like until you check the sizes: five sets hold 36 cards each, so there
 * is no identifiable three. Thirteen sets are unavoidable, two of the five
 * largest still have to be done, and 372 cards is the floor rather than 480.
 *
 * Every figure is derived in lib/cards.ts from the card data, so it cannot
 * drift from the lists beside it, and it degrades correctly: if a future count
 * breaks the tie, the "pick two of these five" panel disappears and the three
 * largest are simply marked skippable.
 *
 * What it deliberately does not do is rank the sets by difficulty. The counts
 * that would feed such a score are all here — areas, climbs, boat trips —
 * but weighting them against each other would be our opinion presented as a
 * route.
 */
export function CardPlanner({
  sets,
  required,
}: {
  sets: readonly CardSet[];
  required: number;
}) {
  const plan = skipPlan(sets, required);
  const saved = plan.allCards - plan.cheapestCards;

  if (plan.skippable.length === 0 && plan.tied.length === 0) {
    return null;
  }

  return (
    <section className="mt-10">
      <h2 className="text-section font-bold tracking-tight">
        The cheapest way to {required} sets
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        You need {required} of the {sets.length} sets, not all of them, and the
        sets are not the same size. {plan.mandatory.length} of them have to be
        done whatever route you take.{" "}
        {plan.tied.length > 0 ? (
          <>
            The other {plan.tied.length} all hold {plan.tied[0].cards} cards, so
            finish any {plan.chooseFromTied} of those and drop the rest. That is{" "}
            <strong className="font-semibold text-ink">
              {plan.cheapestCards} cards instead of {plan.allCards}
            </strong>{" "}
            — {saved} you never have to look for.
          </>
        ) : (
          <>
            The {plan.skippable.length} largest can be dropped, which is{" "}
            <strong className="font-semibold text-ink">
              {plan.cheapestCards} cards instead of {plan.allCards}
            </strong>
            .
          </>
        )}
      </p>

      {plan.tied.length > 0 ? (
        <div className="mt-4 rounded-card border border-accent/40 bg-surface-2 p-4">
          <h3 className="text-sm font-semibold text-ink">
            Pick {plan.chooseFromTied} of these {plan.tied.length} — they are all{" "}
            {plan.tied[0].cards} cards
          </h3>
          <p className="mt-1 text-xs text-muted">
            It makes no difference to the count which you choose, so choose on
            the figures: fewest areas to drive between, fewest rooftops, no
            boat.
          </p>
          <ul className="mt-3 space-y-2">
            {plan.tied.map((effort) => (
              <EffortRow key={effort.slug} effort={effort} />
            ))}
          </ul>
        </div>
      ) : null}

      {plan.skippable.length > 0 ? (
        <div className="mt-4 rounded-card border border-line bg-surface p-4">
          <h3 className="text-sm font-semibold text-ink">
            Safe to skip entirely
          </h3>
          <p className="mt-1 text-xs text-muted">
            {plan.tied.length > 0
              ? `Larger than the cut, so dropping ${plan.skippable.length === 1 ? "it" : "them"} costs you nothing.`
              : `The ${plan.skippable.length} largest sets.`}
          </p>
          <ul className="mt-3 space-y-2">
            {plan.skippable.map((effort) => (
              <EffortRow key={effort.slug} effort={effort} />
            ))}
          </ul>
        </div>
      ) : null}

      <details className="mt-4 rounded-card border border-line bg-surface p-4">
        <summary className="cursor-pointer text-sm font-semibold text-ink">
          The {plan.mandatory.length} sets you cannot avoid
        </summary>
        <ul className="mt-3 space-y-2">
          {plan.mandatory.map((effort) => (
            <EffortRow key={effort.slug} effort={effort} />
          ))}
        </ul>
      </details>
    </section>
  );
}

function EffortRow({ effort }: { effort: SetEffort }) {
  const notes: string[] = [`${effort.regions} areas`];
  if (effort.access.climb > 0) notes.push(`${effort.access.climb} climbs`);
  if (effort.access.boat_or_islands > 0) {
    notes.push(`${effort.access.boat_or_islands} by boat`);
  }
  if (effort.access.safe > 0) notes.push(`${effort.access.safe} in safes`);
  if (effort.access.restricted_area > 0) {
    notes.push(`${effort.access.restricted_area} restricted`);
  }
  if (effort.missable > 0) notes.push(`${effort.missable} can be missed`);

  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <Link
        href={`/cards/${effort.slug}`}
        className="font-medium text-accent hover:underline"
      >
        {effort.name}
      </Link>
      <span className="text-xs tabular-nums text-muted">
        {effort.cards} cards · {notes.join(" · ")}
      </span>
    </li>
  );
}
