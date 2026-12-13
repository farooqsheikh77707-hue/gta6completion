/**
 * "Can I just collect the watches?" — answered as a picture.
 *
 * Styles needs 70 of 79, and the 79 is two things: 45 magazine scans and 34
 * luxury watches. So neither source alone clears the bar, and the page says so
 * in three sentences of arithmetic that a reader has to hold in their head.
 * Two short bars under a threshold line and one that clears it says the same
 * thing in a glance.
 *
 * Generic rather than styles-specific, because the same shape answers the same
 * question wherever a requirement is fed by two sources.
 *
 * Server-rendered SVG following SetSizeChart: every bar carries its number and
 * its shortfall, so nothing depends on reading the axis or on telling two
 * colours apart.
 */

export type ThresholdSource = {
  label: string;
  value: number;
  /** Where it comes from, e.g. "13 + 15 + 17" or "Gang Operations". */
  detail: string;
};

const PLOT_H = 150;
const BASE_Y = 210;
const WIDTH = 760;

export function SourceThresholdChart({
  threshold,
  sources,
  caption,
}: {
  threshold: number;
  /** Exactly two; the chart's whole claim is that neither is enough alone. */
  sources: readonly [ThresholdSource, ThresholdSource];
  caption: string;
}) {
  const total = sources[0].value + sources[1].value;
  if (total <= 0) return null;

  // A chart whose point is "neither alone is enough" is wrong if one is, so it
  // refuses to draw rather than asserting something false.
  if (sources.some((source) => source.value >= threshold)) return null;

  /* One scale for every mark, anchored on the combined total. */
  const y = (value: number) => BASE_Y - (value / total) * PLOT_H;
  const h = (value: number) => (value / total) * PLOT_H;

  const bars = [
    { ...sources[0], x: 90, w: 110, stack: null as number | null },
    { ...sources[1], x: 280, w: 110, stack: null as number | null },
  ];

  return (
    <figure className="mt-8">
      <figcaption className="text-section text-ink">
        Ninguna de las dos mitades basta
      </figcaption>
      <p className="mt-1 text-sm text-muted">{caption}</p>

      <svg
        viewBox={`0 0 ${WIDTH} 268`}
        className="mt-3 w-full"
        role="img"
        aria-label={`${sources[0].label}: ${sources[0].value} en total, y ${sources[1].label}: ${sources[1].value} en total, frente a un requisito de ${threshold}. Ninguno llega por sí solo: a ${sources[0].label} le faltan ${threshold - sources[0].value} y a ${sources[1].label} le faltan ${threshold - sources[1].value}. Juntos suman ${total}, ${total - threshold} más de los necesarios.`}
      >
        {/* The bar to clear. Drawn at its real height on the same scale as the
            bars, which is the one thing a threshold line has to get right. */}
        <line
          x1={60}
          y1={y(threshold)}
          x2={650}
          y2={y(threshold)}
          className="stroke-accent"
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
        <text
          x={WIDTH - 44}
          y={y(threshold) + 4}
          textAnchor="end"
          className="fill-accent"
          style={{ fontSize: 11.5, fontWeight: 700 }}
        >
          necesitas {threshold} de {total}
        </text>

        {bars.map((bar) => (
          <g key={bar.label}>
            <rect
              x={bar.x}
              y={y(bar.value)}
              width={bar.w}
              height={h(bar.value)}
              rx={5}
              className="fill-accent-2/30 stroke-accent-2"
              strokeWidth={1.5}
            />
            <text
              x={bar.x + bar.w / 2}
              y={y(bar.value) + 26}
              textAnchor="middle"
              className="fill-ink"
              style={{ fontSize: 15, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
            >
              {bar.value}
            </text>
            <text
              x={bar.x + bar.w / 2}
              y={y(bar.value) - 10}
              textAnchor="middle"
              className="fill-accent"
              style={{ fontSize: 10.5, fontWeight: 600 }}
            >
              faltan {threshold - bar.value}
            </text>
            <text
              x={bar.x + bar.w / 2}
              y={BASE_Y + 20}
              textAnchor="middle"
              className="fill-ink"
              style={{ fontSize: 11.5, fontWeight: 600 }}
            >
              {bar.label}
            </text>
            <text
              x={bar.x + bar.w / 2}
              y={BASE_Y + 35}
              textAnchor="middle"
              className="fill-muted"
              style={{ fontSize: 10.5 }}
            >
              {bar.detail}
            </text>
          </g>
        ))}

        {/* Both, stacked, so the combined height is visibly the two added. */}
        <g>
          <rect
            x={500}
            y={y(sources[1].value)}
            width={140}
            height={h(sources[1].value)}
            rx={5}
            className="fill-accent-2/30 stroke-accent-2"
            strokeWidth={1.5}
          />
          <rect
            x={500}
            y={y(total)}
            width={140}
            height={h(sources[0].value)}
            rx={5}
            className="fill-warn/30 stroke-warn"
            strokeWidth={1.5}
          />
          <text
            x={570}
            y={y(sources[1].value) + 24}
            textAnchor="middle"
            className="fill-ink"
            style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
          >
            {sources[1].value}
          </text>
          <text
            x={570}
            y={y(total) + 24}
            textAnchor="middle"
            className="fill-ink"
            style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
          >
            {sources[0].value}
          </text>
          <text
            x={570}
            y={y(total) - 10}
            textAnchor="middle"
            className="fill-accent-2"
            style={{ fontSize: 10.5, fontWeight: 600 }}
          >
            lo supera por {total - threshold}
          </text>
          <text
            x={570}
            y={BASE_Y + 20}
            textAnchor="middle"
            className="fill-ink"
            style={{ fontSize: 11.5, fontWeight: 600 }}
          >
            Los dos
          </text>
          <text
            x={570}
            y={BASE_Y + 35}
            textAnchor="middle"
            className="fill-muted"
            style={{ fontSize: 10.5 }}
          >
            {total}, {total - threshold} de sobra
          </text>
        </g>

        <line
          x1={60}
          y1={BASE_Y}
          x2={650}
          y2={BASE_Y}
          className="stroke-line-strong"
          strokeWidth={1.5}
          opacity={0.6}
        />
      </svg>
    </figure>
  );
}
