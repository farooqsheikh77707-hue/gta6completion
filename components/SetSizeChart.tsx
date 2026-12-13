import { displayName } from "@/lib/display-name";

/**
 * Which card sets to complete, drawn rather than described.
 *
 * The page already says "skip the three biggest and you finish with 372 cards
 * instead of 480". That sentence is correct and still takes a moment to
 * believe. Sorted bars make the gap obvious at a glance: three long coral
 * bars at the top, fifteen teal ones under them.
 *
 * Choices, and why:
 *
 * - Server-rendered SVG, no JavaScript. These pages already carry ~180 KB and
 *   a chart library would be absurd for eighteen bars.
 * - Every bar carries its own number, so nothing is hidden behind a hover.
 *   The usual reason to ship a tooltip is to reveal values; there is nothing
 *   left to reveal. That is also the secondary encoding that keeps identity
 *   off colour alone.
 * - Colours are `--accent` and `--accent-2`, which are chosen separately for
 *   light and dark rather than flipped, so the chart follows the theme.
 *   The pair was run through the palette validator: ΔE 32.4 normal vision and
 *   11.1 under deuteranopia, both comfortably above the floor.
 */

/**
 * The Spanish for a card set's type ("Baseball", "Comic"...).
 *
 * The type is a generic word stored in English in the content files, where
 * validators compare it, so it is translated where it is printed. Kept here
 * because this file imports nothing server-only, so the client components
 * that also print the type can share it. An unknown type comes back as it is.
 */
const CARD_TYPES: Readonly<Record<string, string>> = {
  Baseball: "Béisbol",
  Basketball: "Baloncesto",
  Football: "Fútbol americano",
  Soccer: "Fútbol",
  Novelty: "Curiosidades",
  Dancers: "Baile",
  Comic: "Cómic",
};

export function cardTypeLabel(type: string): string {
  return CARD_TYPES[type] ?? type;
}

export type SetSize = {
  name: string;
  total: number | null;
  /** "Baseball", "Comic" and so on, where the category has such a split. */
  type?: string | null;
};

const ROW = 26;
const BAR_H = 12;
const LABEL_W = 190;
const VALUE_W = 34;
const CHART_W = 560;

export function SetSizeChart({
  sets,
  skipCount,
  caption,
}: {
  sets: readonly SetSize[];
  /** How many of the largest can be skipped. */
  skipCount: number;
  caption: string;
}) {
  const sized = sets
    .filter((s): s is SetSize & { total: number } => s.total !== null)
    .sort((a, b) => b.total - a.total);

  if (sized.length < 3) return null;

  const max = sized[0].total;
  const barMax = CHART_W - LABEL_W - VALUE_W;
  const height = sized.length * ROW + 8;

  /*
   * Ties at the cut line.
   *
   * This used to colour the first `skipCount` bars after sorting, which is
   * only meaningful when the sets at that boundary are distinguishable. In
   * the card data five sets hold 36 cards each and three may be skipped, so
   * "the three biggest" named whichever three the sort happened to put
   * first — and the prose on the same page named a different three. Both
   * were right and they contradicted each other in front of the reader.
   *
   * So a set is only marked "skip" if it is strictly larger than the cut.
   * Sets level with it are marked "choose": any of them will do, and the
   * legend says how many to take. Where nothing ties, this behaves exactly
   * as it did before.
   */
  const cutoff = sized[skipCount - 1].total;
  const definite = sized.filter((s) => s.total > cutoff);
  const tied = sized.filter((s) => s.total === cutoff);
  const slotsLeft = skipCount - definite.length;
  /** True when the reader genuinely has a choice to make. */
  const hasChoice = tied.length > slotsLeft;

  const state = (set: { total: number }): "skip" | "choose" | "keep" => {
    if (set.total > cutoff) return "skip";
    if (set.total === cutoff) return hasChoice ? "choose" : "skip";
    return "keep";
  };

  const kept = sized.slice(skipCount);
  const keptTotal = kept.reduce((n, s) => n + s.total, 0);
  const allTotal = sized.reduce((n, s) => n + s.total, 0);

  return (
    <figure className="mt-8">
      <figcaption className="text-section text-ink">
        Qué sets hacer y cuáles saltarte
      </figcaption>
      <p className="mt-1 text-sm text-muted">{caption}</p>

      {/* Legend. Present because there are two groups; the bars are also
          labelled, so colour is never the only signal. */}
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-4 rounded-sm bg-accent"
          />
          <span className="text-muted">
            {hasChoice
              ? `Sáltate ${slotsLeft} cualesquiera de estos ${tied.length}: todos tienen ${cutoff} cartas`
              : `Sáltate estos ${skipCount}: los más grandes`}
          </span>
        </span>
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-4 rounded-sm bg-accent-2"
          />
          <span className="text-muted">
            Completa estos {kept.length}: {keptTotal} cartas
          </span>
        </span>
      </p>

      <svg
        viewBox={`0 0 ${CHART_W} ${height}`}
        className="mt-3 w-full"
        role="img"
        aria-label={
          hasChoice
            ? `Gráfico de barras de ${sized.length} sets de cartas por tamaño. ${tied.length} sets tienen ${cutoff} cartas cada uno, el máximo de cualquier set; si te saltas ${slotsLeft} cualesquiera de ellos, quedan ${keptTotal} cartas en ${kept.length} sets en lugar de ${allTotal}.`
            : `Gráfico de barras de ${sized.length} sets de cartas por tamaño. Los ${skipCount} más grandes suman ${allTotal - keptTotal} cartas entre todos y se pueden saltar, así que quedan ${keptTotal} cartas en ${kept.length} sets.`
        }
      >
        {sized.map((set, index) => {
          const kind = state(set);
          const y = index * ROW + 4;
          const w = Math.max(3, Math.round((set.total / max) * barMax));

          return (
            <g key={set.name}>
              <text
                x={LABEL_W - 8}
                y={y + BAR_H - 1}
                textAnchor="end"
                className="fill-muted"
                style={{ fontSize: 11 }}
              >
                {displayName(set.name)}
              </text>

              {/* A "choose" bar is the skip colour, outlined rather than
                  filled: it is a candidate, not a decision. Shape carries
                  that as well as colour, so it survives being read in
                  greyscale — the same rule the rest of the site follows. */}
              <rect
                x={LABEL_W}
                y={y}
                width={w}
                height={BAR_H}
                rx={4}
                className={
                  kind === "keep"
                    ? "fill-accent-2"
                    : kind === "skip"
                      ? "fill-accent"
                      : "fill-accent/25 stroke-accent"
                }
                strokeWidth={kind === "choose" ? 1.5 : 0}
                strokeDasharray={kind === "choose" ? "3 2" : undefined}
              />

              <text
                x={LABEL_W + w + 6}
                y={y + BAR_H - 1}
                className="fill-ink"
                style={{ fontSize: 11, fontVariantNumeric: "tabular-nums" }}
              >
                {set.total}
              </text>
            </g>
          );
        })}
      </svg>

      {/* The same numbers as text, for anyone who cannot use the chart. */}
      <details className="mt-2 text-xs text-muted">
        <summary className="row-tap inline-flex cursor-pointer items-center hover:text-ink">
          Ver los tamaños como lista
        </summary>
        <ul className="mt-2 space-y-0.5 pl-4">
          {sized.map((set) => {
            const kind = state(set);
            return (
              <li key={set.name}>
                {displayName(set.name)}
                {set.type ? ` (${cardTypeLabel(set.type)})` : ""}: {set.total} cartas
                {kind === "skip"
                  ? " (saltar)"
                  : kind === "choose"
                    ? ` (uno de los ${tied.length}, de los que puedes saltarte ${slotsLeft})`
                    : ""}
              </li>
            );
          })}
        </ul>
      </details>
    </figure>
  );
}
