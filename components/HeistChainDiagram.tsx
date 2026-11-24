import Link from "next/link";

/**
 * Three missions, one consequence, drawn because prose keeps losing it.
 *
 * Crates saved in Company Property become explosive charges in Hidden Charges,
 * and the towers those bring down decide how long you get inside the bank in
 * The Cartel Heist. Every guide we read describes one of those missions at a
 * time, so the chain is invisible: a reader loses crates in the first mission
 * and finds out two missions later, with no way back.
 *
 * It earns a drawing rather than a sentence because the thing to understand is
 * a relationship across three pages, which is exactly what a sentence is bad
 * at and a left-to-right flow is good at.
 *
 * Server-rendered SVG, no JavaScript, following SetSizeChart: colour comes from
 * the theme tokens, and every arrow carries its own number so colour is never
 * the only signal. `--accent-2` for the intact chain and `--accent` for the
 * degraded one is the pair already validated for this site (ΔE 32.4 normal,
 * 11.1 deuteranopia).
 *
 * The quantities are the sourced ones: three crates, three towers, and a little
 * under eleven minutes with all three down. The timer is reported between 10:47
 * and 11 minutes, so the drawing says "about".
 */

const STAGES = [
  {
    id: "m-company-property",
    slug: "company-property",
    name: "Company Property",
    under: "load 3 weapon crates",
  },
  {
    id: "m-hidden-charges",
    slug: "hidden-charges",
    name: "Hidden Charges",
    under: "East / South / West towers",
  },
  {
    id: "m-the-cartel-heist",
    slug: "the-cartel-heist",
    name: "The Cartel Heist",
    under: "time inside the vault",
  },
] as const;

const BOX_W = 170;
const BOX_H = 64;
const GAP = 175;
const LEFT = 30;

export function HeistChainDiagram({ currentId }: { currentId: string }) {
  const onChain = STAGES.some((stage) => stage.id === currentId);
  if (!onChain) return null;

  const x = (index: number) => LEFT + index * (BOX_W + GAP);
  const others = STAGES.filter((stage) => stage.id !== currentId);

  return (
    <figure className="mt-8">
      <figcaption className="text-section font-bold tracking-tight text-ink">
        This mission is part of a chain
      </figcaption>
      <p className="mt-1 text-sm text-muted">
        What you save here decides how much time you get inside the bank, two
        missions later. Nothing on screen tells you that at the time.
      </p>

      <svg
        viewBox="0 0 920 310"
        className="mt-3 w-full"
        role="img"
        aria-label="Crates saved in Company Property become explosive charges in Hidden Charges, which become cell towers destroyed, which become minutes inside the bank during The Cartel Heist. Saving all three crates gives about eleven minutes. Every crate lost is one charge fewer, one tower fewer and less time. Hidden Charges still reports success with a single charge, which is why players arrive short."
      >
        <defs>
          <marker
            id="hc-arrow-keep"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" className="fill-accent-2" />
          </marker>
          <marker
            id="hc-arrow-lose"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" className="fill-accent" />
          </marker>
          <marker
            id="hc-arrow-note"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" className="fill-warn" />
          </marker>
        </defs>

        {STAGES.map((stage, index) => {
          const here = stage.id === currentId;
          return (
            <g key={stage.id}>
              {/* The mission you are reading is filled, so you can place
                  yourself in the chain without reading the labels. */}
              <rect
                x={x(index)}
                y={92}
                width={BOX_W}
                height={BOX_H}
                rx={8}
                className={here ? "fill-accent-2/15 stroke-accent-2" : "stroke-border-strong"}
                fill={here ? undefined : "none"}
                strokeWidth={here ? 2 : 1.5}
              />
              <text
                x={x(index) + BOX_W / 2}
                y={118}
                textAnchor="middle"
                className="fill-ink"
                style={{ fontSize: 13, fontWeight: 600 }}
              >
                {stage.name}
              </text>
              <text
                x={x(index) + BOX_W / 2}
                y={138}
                textAnchor="middle"
                className="fill-muted"
                style={{ fontSize: 11 }}
              >
                {stage.under}
              </text>
              {here ? (
                <text
                  x={x(index) + BOX_W / 2}
                  y={82}
                  textAnchor="middle"
                  className="fill-accent-2"
                  style={{ fontSize: 10.5, fontWeight: 700 }}
                >
                  you are here
                </text>
              ) : null}
            </g>
          );
        })}

        {/* The intact chain */}
        {[0, 1].map((i) => (
          <line
            key={`keep-${i}`}
            x1={x(i) + BOX_W}
            y1={112}
            x2={x(i + 1) - 5}
            y2={112}
            className="stroke-accent-2"
            strokeWidth={2}
            markerEnd="url(#hc-arrow-keep)"
          />
        ))}
        <g className="fill-accent-2" style={{ fontSize: 11.5, fontWeight: 600 }} textAnchor="middle">
          <text x={285} y={102}>3 crates saved</text>
          <text x={285} y={130}>= 3 charges</text>
          <text x={630} y={102}>3 towers down</text>
          <text x={630} y={130}>≈ 11 minutes</text>
        </g>

        {/* The degraded chain */}
        {[0, 1].map((i) => (
          <line
            key={`lose-${i}`}
            x1={x(i) + BOX_W}
            y1={196}
            x2={x(i + 1) - 5}
            y2={196}
            className="stroke-accent"
            strokeWidth={2}
            markerEnd="url(#hc-arrow-lose)"
          />
        ))}
        <g className="fill-accent" style={{ fontSize: 11.5, fontWeight: 600 }} textAnchor="middle">
          <text x={285} y={188}>each crate lost</text>
          <text x={285} y={214}>= 1 charge fewer</text>
          <text x={630} y={188}>fewer towers</text>
          <text x={630} y={214}>less time</text>
        </g>

        {STAGES.map((stage, index) => (
          <line
            key={`drop-${stage.id}`}
            x1={x(index) + BOX_W / 2}
            y1={156}
            x2={x(index) + BOX_W / 2}
            y2={192}
            className="stroke-border-strong"
            strokeWidth={1}
            strokeDasharray="3 3"
            opacity={0.5}
          />
        ))}

        {/* Why it catches people out */}
        <rect
          x={320}
          y={244}
          width={280}
          height={48}
          rx={8}
          fill="none"
          className="stroke-warn"
          strokeWidth={1.5}
        />
        <text x={460} y={263} textAnchor="middle" className="fill-warn" style={{ fontSize: 11.5, fontWeight: 700 }}>
          Why people arrive short
        </text>
        <text x={460} y={280} textAnchor="middle" className="fill-warn" style={{ fontSize: 11 }}>
          one charge still completes the mission
        </text>
        <line
          x1={460}
          y1={222}
          x2={460}
          y2={242}
          className="stroke-warn"
          strokeWidth={1.5}
          markerEnd="url(#hc-arrow-note)"
        />
      </svg>

      <p className="mt-3 text-sm">
        {others.map((stage, index) => (
          <span key={stage.id}>
            {index > 0 ? " · " : ""}
            <Link
              href={`/missions/${stage.slug}`}
              className="font-medium text-accent hover:underline"
            >
              {stage.name}
            </Link>
          </span>
        ))}
      </p>
    </figure>
  );
}
