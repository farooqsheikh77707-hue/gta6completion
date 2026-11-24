/**
 * How much of the game official 100% lets you skip.
 *
 * The page already makes this argument in prose — most requirements ask for a
 * share rather than the lot, so a player can reach 100% with hundreds of
 * individual things undone. It is the most surprising true thing on the site
 * and it reads as an aside, because the evidence is eighteen separate "200 of
 * 277" figures scattered across eighteen pages.
 *
 * Stacked on one axis the argument is the picture: a column of teal you have
 * to do, with a wide coral margin beside it that you never have to touch. The
 * total of that margin is the headline, and it is big.
 *
 * Earns a drawing rather than a sentence because the claim is about an
 * aggregate — the sum of eighteen gaps — which a reader cannot hold in their
 * head from a list.
 *
 * Following SetSizeChart: server-rendered, no JavaScript, every bar carrying
 * its own numbers so colour is never the only signal, and the already
 * validated accent/accent-2 pair.
 */

export type RequirementMargin = {
  id: string;
  name: string;
  required: number;
  totalAvailable: number;
};

const ROW = 24;
const BAR_H = 12;
const LABEL_W = 250;
const VALUE_W = 86;
const WIDTH = 880;

export function RequirementMarginChart({
  requirements,
  noMarginCount,
}: {
  requirements: readonly RequirementMargin[];
  /** Requirements that demand the lot, for the line under the chart. */
  noMarginCount: number;
}) {
  const withMargin = requirements
    .filter((r) => r.totalAvailable > r.required)
    .map((r) => ({ ...r, skippable: r.totalAvailable - r.required }))
    .sort((a, b) => b.skippable - a.skippable);

  if (withMargin.length < 3) return null;

  const max = Math.max(...withMargin.map((r) => r.totalAvailable));
  const barMax = WIDTH - LABEL_W - VALUE_W;
  const height = withMargin.length * ROW + 8;

  const skippable = withMargin.reduce((n, r) => n + r.skippable, 0);
  const needed = withMargin.reduce((n, r) => n + r.required, 0);
  const available = withMargin.reduce((n, r) => n + r.totalAvailable, 0);

  return (
    <figure className="mt-8">
      <figcaption className="text-section font-bold tracking-tight text-ink">
        What official 100% lets you skip
      </figcaption>
      <p className="mt-1 text-sm text-muted">
        Across these {withMargin.length} requirements you need{" "}
        {needed.toLocaleString("en-GB")} of {available.toLocaleString("en-GB")}{" "}
        things — so{" "}
        <strong className="text-ink">
          {skippable.toLocaleString("en-GB")} of them can be left undone
        </strong>{" "}
        and the game still calls it 100%.
      </p>

      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-4 rounded-sm bg-accent-2" />
          <span className="text-muted">What you have to do</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-4 rounded-sm bg-accent" />
          <span className="text-muted">What you can skip</span>
        </span>
      </p>

      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="mt-3 w-full"
        role="img"
        aria-label={`Stacked bar chart of ${withMargin.length} completion requirements. Together they need ${needed} of ${available} things, leaving ${skippable} that can be skipped. The largest margins are ${withMargin
          .slice(0, 3)
          .map((r) => `${r.name}, ${r.required} of ${r.totalAvailable}`)
          .join("; ")}.`}
      >
        {withMargin.map((r, index) => {
          const y = index * ROW + 4;
          const fullW = Math.max(3, Math.round((r.totalAvailable / max) * barMax));
          const doneW = Math.max(2, Math.round((r.required / r.totalAvailable) * fullW));

          return (
            <g key={r.id}>
              <text
                x={LABEL_W - 8}
                y={y + BAR_H - 1}
                textAnchor="end"
                className="fill-muted"
                style={{ fontSize: 11 }}
              >
                {r.name}
              </text>

              {/* The skippable remainder sits behind, so the two read as one
                  bar split rather than two bars to compare. */}
              <rect
                x={LABEL_W}
                y={y}
                width={fullW}
                height={BAR_H}
                rx={4}
                className="fill-accent"
              />
              <rect
                x={LABEL_W}
                y={y}
                width={doneW}
                height={BAR_H}
                rx={4}
                className="fill-accent-2"
              />

              <text
                x={LABEL_W + fullW + 6}
                y={y + BAR_H - 1}
                className="fill-ink"
                style={{ fontSize: 11, fontVariantNumeric: "tabular-nums" }}
              >
                {r.required} of {r.totalAvailable}
              </text>
            </g>
          );
        })}
      </svg>

      <p className="mt-2 text-xs text-muted">
        Sorted by how much each one lets you skip. The other {noMarginCount}{" "}
        requirements have no margin at all — those ask for every single one, and
        skipping any of them is the difference between 100% and not.
      </p>
    </figure>
  );
}
