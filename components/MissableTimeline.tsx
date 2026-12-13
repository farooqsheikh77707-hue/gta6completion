/**
 * When each window shuts, per chapter.
 *
 * The missables page lists every warning we publish, one after another, and
 * that is the right list but the wrong shape for one question a reader keeps
 * asking: how long have I got. A warning that says "before Tourist Trap" means
 * nothing until you know Tourist Trap is the twentieth of twenty-two.
 *
 * Drawn on one axis, the answer is immediate — and so is something the list
 * cannot show at all: in Chapter 1 three separate windows shut on the same
 * mission, which is why that mission is the chapter's warning rather than its
 * finale.
 *
 * Everything here is derived from the mission data, nothing is hardcoded. The
 * bracket runs from the mission that owns the warning to the mission named in
 * its `lockedAfter`, so if the chapter is reordered or a deadline is corrected
 * the drawing follows. A diagram that can contradict its own page is worse
 * than no diagram.
 */

import { PATHS } from "@/lib/paths";
import Link from "next/link";

import { missionSlug } from "@/lib/missions";
import type { TrackedGroup } from "@/lib/types";
import { missionName } from "@/lib/mission-names";

const ROW = 30;
const TOP = 34;
const LEFT = 188;
const RIGHT = 36;
const WIDTH = 900;

export function MissableTimeline({ chapter }: { chapter: TrackedGroup }) {
  const items = chapter.items.filter((item) => item.status === "active");
  const positionOf = new Map(items.map((item, index) => [item.id, index]));

  const windows = items
    .map((item) => {
      if (!item.missable) return null;
      const from = positionOf.get(item.id);
      if (from === undefined) return null;

      // A deadline is either another mission in this chapter or the chapter
      // itself, which means "the end of it".
      const target = positionOf.get(item.missable.lockedAfter);
      const to = target ?? items.length - 1;

      /*
       * The deadline needs its own spoiler check, not just the warning's.
       *
       * The first version of this protected the bar label and then named the
       * deadline mission anyway — including inside the aria-label, so a screen
       * reader user got the spoiler that a sighted reader was being shielded
       * from. Every Chapter 5 mission is hidden, so that chapter leaked three
       * names.
       */
      const deadlineItem =
        target === undefined ? null : (items[target] ?? null);
      const deadlineHidden = deadlineItem?.spoiler ?? false;

      return {
        id: item.id,
        name: missionName(item),
        spoiler: item.spoiler,
        from,
        to: Math.max(to, from),
        permanent: item.missable.permanent,
        closesAtChapterEnd: target === undefined,
        deadlineHidden,
        deadline: deadlineHidden
          ? "una misión posterior"
          : (item.missable.lockedAfterLabel ?? item.missable.lockedAfter),
      };
    })
    .filter((w): w is NonNullable<typeof w> => w !== null);

  // Two or more is where a timeline beats the list; one warning is a sentence.
  if (windows.length < 2) return null;

  const span = Math.max(items.length - 1, 1);
  const plot = WIDTH - LEFT - RIGHT;
  const at = (index: number) => LEFT + (index / span) * plot;
  const height = TOP + windows.length * ROW + 46;

  // Where several windows end together, which is the point of the drawing.
  const endings = new Map<number, number>();
  for (const w of windows) endings.set(w.to, (endings.get(w.to) ?? 0) + 1);
  const cliff = [...endings.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1])[0];

  return (
    <figure className="mt-6">
      <figcaption className="font-semibold text-ink">
        {chapter.name}: cuánto margen tienes
      </figcaption>

      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="mt-2 w-full"
        role="img"
        aria-label={`Cronología de las ${items.length} misiones de ${chapter.name}, con ${windows.length} plazos que se cierran. ${windows
          .map(
            (w) =>
              `${w.spoiler ? "Una misión oculta" : w.name}: el plazo se cierra ${
                w.closesAtChapterEnd ? "al terminar el capítulo" : `con ${w.deadline}`
              }`,
          )
          .join(". ")}.`}
      >
        {/* Where several windows shut at once */}
        {cliff ? (
          <>
            <line
              x1={at(cliff[0])}
              y1={TOP - 14}
              x2={at(cliff[0])}
              y2={TOP + windows.length * ROW + 6}
              className="stroke-accent"
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
            <text
              x={at(cliff[0])}
              y={TOP - 20}
              textAnchor="middle"
              className="fill-accent"
              style={{ fontSize: 10.5, fontWeight: 700 }}
            >
              Aquí se cierran {cliff[1]} plazos
            </text>
          </>
        ) : null}

        {windows.map((w, index) => {
          const y = TOP + index * ROW;
          const x1 = at(w.from);
          const x2 = at(w.to);
          // A zero-length window means "act before this mission starts", so it
          // is drawn as a point rather than a bar that suggests slack.
          const barW = Math.max(x2 - x1, 5);
          const tone =
            w.permanent === true
              ? "fill-accent/25 stroke-accent"
              : w.permanent === null
                ? "fill-disputed/25 stroke-disputed"
                : "fill-accent-2/25 stroke-accent-2";

          return (
            <g key={w.id}>
              <text
                x={LEFT - 10}
                y={y + 13}
                textAnchor="end"
                className="fill-ink"
                style={{ fontSize: 11.5 }}
              >
                {w.spoiler ? "Oculta hasta que la muestres" : w.name}
              </text>
              <rect x={x1} y={y} width={barW} height={17} rx={4} className={tone} strokeWidth={1.2} />
              <text
                x={x1 + barW + 8}
                y={y + 13}
                className="fill-muted"
                style={{ fontSize: 10.5 }}
              >
                {w.closesAtChapterEnd
                  ? "hasta el final del capítulo"
                  : w.to === w.from
                    ? "antes de que empiece"
                    : `hasta ${w.deadline}`}
              </text>
            </g>
          );
        })}

        {/* Axis: first and last only. Numbering every mission would be noise. */}
        <line
          x1={LEFT}
          y1={TOP + windows.length * ROW + 14}
          x2={WIDTH - RIGHT}
          y2={TOP + windows.length * ROW + 14}
          className="stroke-line-strong"
          strokeWidth={1.5}
          opacity={0.6}
        />
        <text
          x={LEFT}
          y={TOP + windows.length * ROW + 32}
          textAnchor="middle"
          className="fill-muted"
          style={{ fontSize: 10 }}
        >
          1
        </text>
        <text
          x={WIDTH - RIGHT}
          y={TOP + windows.length * ROW + 32}
          textAnchor="middle"
          className="fill-muted"
          style={{ fontSize: 10 }}
        >
          {items.length}
        </text>
        <text
          x={(LEFT + WIDTH - RIGHT) / 2}
          y={TOP + windows.length * ROW + 32}
          textAnchor="middle"
          className="fill-muted"
          style={{ fontSize: 10 }}
        >
          número de misión en este capítulo
        </text>
      </svg>

      <p className="mt-2 text-xs text-muted">
        El color de cada barra indica lo definitiva que es la pérdida: coral si
        se pierde para siempre, ámbar donde las guías no coinciden y verde
        azulado donde se puede recuperar más tarde. Cada barra lleva además su
        etiqueta, así que el color nunca es la única señal.{" "}
        {windows.some((w) => !w.spoiler) ? (
          <>
            Páginas de las misiones:{" "}
            {windows
              .filter((w) => !w.spoiler)
              .map((w, index) => (
                <span key={w.id}>
                  {index > 0 ? ", " : ""}
                  <Link
                    href={`${PATHS.missions}/${missionSlug(w.id)}`}
                    className="text-accent hover:underline"
                  >
                    {w.name}
                  </Link>
                </span>
              ))}
            .
          </>
        ) : null}
      </p>
    </figure>
  );
}
