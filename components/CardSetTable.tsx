import Link from "next/link";

import { cardTypeLabel } from "@/components/SetSizeChart";
import { PATHS } from "@/lib/paths";
import { displayName } from "@/lib/display-name";
import type { TrackedGroup } from "@/lib/types";
import { fill, ui } from "@/lib/ui";

/**
 * The eighteen card sets, as a table you can actually plan from.
 *
 * It replaced a plain name-and-number list after a comparison with IGN's
 * page, which carries a set, a type, a card count and a tick box per row.
 * Three of those four we can now match: the types came from that comparison
 * and the counts were already ours. The fourth is a data-model decision
 * rather than a layout one, and is not taken here — see the note under the
 * table.
 *
 * The column IGN does not have is the one worth most. You need 15 of 18
 * sets, and five sets hold 36 cards each, so the arithmetic is not "skip the
 * three biggest": thirteen sets are unavoidable, and of the five largest you
 * do any two and drop three. A completionist planning a route wants to know
 * which thirteen they cannot escape, and no amount of card-by-card detail
 * substitutes for that.
 *
 * Derived from the data rather than written down, so it cannot drift: the
 * cut is "how many sets may be skipped", everything smaller than the sets at
 * that cut is mandatory, and the sets level with it are the choice.
 */

type Row = TrackedGroup["breakdown"][number];

export function CardSetTable({
  group,
  required,
}: {
  group: TrackedGroup;
  /** How many of the sets the 100% requirement asks you to finish. */
  required: number;
}) {
  const sets = group.breakdown.filter(
    (row): row is Row & { total: number } => row.total !== null,
  );
  if (sets.length === 0) return null;

  const sorted = [...sets].sort((a, b) => b.total - a.total);
  const skippable = sorted.length - required;

  // The size at the cut, and how many sets sit level with it.
  const cutoff = sorted[Math.max(skippable - 1, 0)]?.total ?? 0;
  const tied = sorted.filter((row) => row.total === cutoff);
  const mustDoOfTied = Math.max(tied.length - skippable, 0);
  const hasChoice = skippable > 0 && tied.length > skippable;

  const mandatory = sorted.filter((row) => row.total < cutoff);
  const totalCards = sets.reduce((n, row) => n + row.total, 0);
  const cheapest = [...mandatory]
    .sort((a, b) => a.total - b.total)
    .concat(tied.slice(0, mustDoOfTied))
    .reduce((n, row) => n + row.total, 0);

  const status = (row: Row & { total: number }) =>
    hasChoice && row.total === cutoff
      ? {
          label: fill(ui.cards.statusPick, {
            choose: String(mustDoOfTied),
            tied: String(tied.length),
          }),
          tone: "choice" as const,
        }
      : row.total > cutoff
        ? { label: ui.cards.statusSkippable, tone: "skip" as const }
        : { label: ui.cards.statusUnavoidable, tone: "must" as const };

  return (
    <section className="mt-10">
      <h2 className="text-section">
        Los {sets.length} sets de cartas coleccionables
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Hay que hacer {mandatory.length} de los {sets.length} sets sí o sí,
        elijas la ruta que elijas. {hasChoice ? (
          <>
            Los otros {tied.length} tienen el mismo tamaño, así que termina{" "}
            {mustDoOfTied} cualesquiera de ellos y deja el resto. Eso son{" "}
            {cheapest} cartas en lugar de {totalCards}.
          </>
        ) : null}
      </p>

      {/*
        One source of rows, two presentations.

        A four-column table is right on a laptop and unreadable on a phone —
        the set names alone run to thirty characters. Below the small
        breakpoint each row becomes a block with its labels attached, which
        is the same information without a horizontal scrollbar. The markup is
        duplicated rather than being a table that pretends to reflow,
        because a <table> forced into blocks loses its semantics anyway.
      */}
      {/* overflow-x-auto, not overflow-hidden. The small breakpoint is
          640px and four columns of thirty-character set names do not
          always fit there; hidden would silently clip the last column,
          which is worse than a scrollbar. The HTML audit flagged this the
          first time it ran against the new table. */}
      <div className="mt-4 hidden overflow-x-auto rounded-card border border-line sm:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{ui.cards.tableCaption}</caption>
          <thead>
            <tr className="bg-surface-2 text-left">
              <th scope="col" className="px-3 py-2 font-semibold">
                {ui.cards.cardSet}
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                {ui.cards.colType}
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                {ui.cards.colCards}
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                {ui.cards.neededFor100}
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => {
              const state = status(row);
              return (
                <tr key={row.name} className="border-t border-line bg-surface">
                  <th
                    scope="row"
                    className="px-3 py-2 text-left font-medium text-ink"
                  >
                    {displayName(row.name)}
                    {row.note ? (
                      <span className="mt-0.5 block text-xs font-normal text-muted/80">
                        {row.note}
                      </span>
                    ) : null}
                  </th>
                  <td className="px-3 py-2 text-muted">{row.type ? cardTypeLabel(row.type) : "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-ink">
                    {row.total}
                  </td>
                  <td className="px-3 py-2">
                    <StatusTag tone={state.tone} label={state.label} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="mt-4 space-y-2 sm:hidden">
        {sorted.map((row) => {
          const state = status(row);
          return (
            <li
              key={row.name}
              className="rounded-card border border-line bg-surface p-3"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-ink">{displayName(row.name)}</span>
                <span className="shrink-0 tabular-nums text-ink">
                  {row.total}
                  <span className="text-muted">{ui.cards.cardsSuffix}</span>
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {row.type ? (
                  <span className="rounded border border-line px-1.5 text-[11px] text-muted">
                    {cardTypeLabel(row.type)}
                  </span>
                ) : null}
                <StatusTag tone={state.tone} label={state.label} />
              </div>
              {row.note ? (
                <p className="mt-1.5 text-xs text-muted/80">{row.note}</p>
              ) : null}
            </li>
          );
        })}
      </ul>

      {/*
        This panel used to explain why there were no per-card locations here.
        There are now: all 480 have one, compiled from published guides and
        credited per card, on their own pages under /cartas.

        It still is not a map. Nobody has published coordinates we can check,
        so the locations are written directions rather than pins, and the panel
        says which of the two this is rather than letting the word "locations"
        imply the other.
      */}
      <div className="mt-4 rounded-card border border-line bg-surface-2 p-4 text-sm">
        <h3 className="font-semibold text-ink">{ui.cards.lookingForOne}</h3>
        <p className="mt-1 text-muted">
          {fill(ui.cards.singleCardBody, { total: String(totalCards) })}
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <Link
            href={PATHS.cards}
            className="font-medium text-accent hover:underline"
          >
            {ui.cards.everyCard}
          </Link>
          <Link
            href={PATHS.cardsSafeCodes}
            className="font-medium text-accent hover:underline"
          >
            {ui.cards.safeCodesLink}
          </Link>
          <Link
            href={PATHS.cardsMissable}
            className="font-medium text-accent hover:underline"
          >
            {ui.cards.whatYouCanMiss}
          </Link>
        </p>
      </div>
    </section>
  );
}

function StatusTag({
  tone,
  label,
}: {
  tone: "must" | "choice" | "skip";
  label: string;
}) {
  // Text first, colour second: the label says which it is on its own.
  const className =
    tone === "must"
      ? "border-line-strong text-ink"
      : tone === "choice"
        ? "border-accent/60 text-accent"
        : "border-line text-muted";

  return (
    <span
      className={`inline-flex rounded border px-1.5 py-0.5 text-[11px] whitespace-nowrap ${className}`}
    >
      {label}
    </span>
  );
}
