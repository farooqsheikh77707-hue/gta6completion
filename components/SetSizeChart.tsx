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

export type SetSize = {
  name: string;
  total: number | null;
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
    .filter((s): s is { name: string; total: number } => s.total !== null)
    .sort((a, b) => b.total - a.total);

  if (sized.length < 3) return null;

  const max = sized[0].total;
  const barMax = CHART_W - LABEL_W - VALUE_W;
  const height = sized.length * ROW + 8;

  const kept = sized.slice(skipCount);
  const keptTotal = kept.reduce((n, s) => n + s.total, 0);
  const allTotal = sized.reduce((n, s) => n + s.total, 0);

  return (
    <figure className="mt-8">
      <figcaption className="text-section font-bold tracking-tight text-ink">
        Which sets to do, and which to skip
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
            Skip these {skipCount} — the biggest
          </span>
        </span>
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-4 rounded-sm bg-accent-2"
          />
          <span className="text-muted">
            Complete these {kept.length} — {keptTotal} cards
          </span>
        </span>
      </p>

      <svg
        viewBox={`0 0 ${CHART_W} ${height}`}
        className="mt-3 w-full"
        role="img"
        aria-label={`Bar chart of ${sized.length} card sets by size. The ${skipCount} largest hold ${allTotal - keptTotal} cards between them and can be skipped, leaving ${keptTotal} cards across ${kept.length} sets.`}
      >
        {sized.map((set, index) => {
          const skip = index < skipCount;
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
                {set.name}
              </text>

              <rect
                x={LABEL_W}
                y={y}
                width={w}
                height={BAR_H}
                rx={4}
                className={skip ? "fill-accent" : "fill-accent-2"}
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
          Read the sizes as a list
        </summary>
        <ul className="mt-2 space-y-0.5 pl-4">
          {sized.map((set, index) => (
            <li key={set.name}>
              {set.name} — {set.total} cards
              {index < skipCount ? " (skip)" : ""}
            </li>
          ))}
        </ul>
      </details>
    </figure>
  );
}
