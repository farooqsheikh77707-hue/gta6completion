import Link from "next/link";

import { skipPlan } from "@/lib/cards";
import type { SetEffort } from "@/lib/cards";
import { cardSetPath } from "@/lib/paths";
import type { CardSet } from "@/lib/types";
import { fill, ui } from "@/lib/ui";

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
      <h2 className="text-section">
        {fill(ui.cards.planHeading, { required: String(required) })}
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        {fill(ui.cards.planLead, {
          required: String(required),
          total: String(sets.length),
          mandatory: String(plan.mandatory.length),
        })}
        {plan.tied.length > 0 ? (
          <>
            {fill(ui.cards.planTiedBody, {
              tied: String(plan.tied.length),
              cards: String(plan.tied[0].cards),
              choose: String(plan.chooseFromTied),
            })}
            <strong className="font-semibold text-ink">
              {fill(ui.cards.planInsteadOf, {
                cheapest: String(plan.cheapestCards),
                all: String(plan.allCards),
              })}
            </strong>
            {fill(ui.cards.planTiedTail, { saved: String(saved) })}
          </>
        ) : (
          <>
            {fill(ui.cards.planNoTiedBody, {
              skippable: String(plan.skippable.length),
            })}
            <strong className="font-semibold text-ink">
              {fill(ui.cards.planInsteadOf, {
                cheapest: String(plan.cheapestCards),
                all: String(plan.allCards),
              })}
            </strong>
            .
          </>
        )}
      </p>

      {plan.tied.length > 0 ? (
        <div className="mt-4 rounded-card border border-accent/40 bg-surface-2 p-4">
          <h3 className="text-sm font-semibold text-ink">
            {fill(ui.cards.planPick, {
              choose: String(plan.chooseFromTied),
              tied: String(plan.tied.length),
              cards: String(plan.tied[0].cards),
            })}
          </h3>
          <p className="mt-1 text-xs text-muted">{ui.cards.noDifference}</p>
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
            {ui.cards.safeToSkip}
          </h3>
          <p className="mt-1 text-xs text-muted">
            {plan.tied.length > 0
              ? plan.skippable.length === 1
                ? ui.cards.planDropCostsNothingOne
                : ui.cards.planDropCostsNothingMany
              : fill(ui.cards.planLargestSets, {
                  count: String(plan.skippable.length),
                })}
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
          {fill(ui.cards.planUnavoidable, {
            count: String(plan.mandatory.length),
          })}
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
  const note = (template: string, count: number) =>
    fill(template, { count: String(count) });

  const notes: string[] = [note(ui.cards.effortAreas, effort.regions)];
  if (effort.access.climb > 0) {
    notes.push(note(ui.cards.effortClimbs, effort.access.climb));
  }
  if (effort.access.boat_or_islands > 0) {
    notes.push(note(ui.cards.effortBoat, effort.access.boat_or_islands));
  }
  if (effort.access.safe > 0) {
    notes.push(note(ui.cards.effortSafes, effort.access.safe));
  }
  if (effort.access.restricted_area > 0) {
    notes.push(note(ui.cards.effortRestricted, effort.access.restricted_area));
  }
  if (effort.missable > 0) {
    notes.push(note(ui.cards.effortMissable, effort.missable));
  }

  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <Link
        href={cardSetPath(effort.slug)}
        className="font-medium text-accent hover:underline"
      >
        {effort.name}
      </Link>
      <span className="text-xs tabular-nums text-muted">
        {fill(ui.cards.effortCards, { cards: String(effort.cards) })} ·{" "}
        {notes.join(" · ")}
      </span>
    </li>
  );
}
