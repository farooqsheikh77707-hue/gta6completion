import Link from "next/link";

import { PATHS } from "@/lib/paths";
import { nameInSentence } from "@/lib/item-label";
import { displayName } from "@/lib/display-name";
import { cardTypeLabel } from "@/components/SetSizeChart";
import { isCrossChecked } from "@/lib/types";
import type { TrackedGroup } from "@/lib/types";

/**
 * The parts of a category page that have to cope with sparse data.
 *
 * Every section here renders only when it has something real to say, so a
 * category with nothing but a name degrades to a short honest page rather
 * than a scaffold full of empty headings.
 */

export function CategoryEvidence({ group }: { group: TrackedGroup }) {
  if (!group.evidence) return null;

  const { agreement, conflicts } = group.evidence;

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-base font-semibold">Cómo hemos comprobado estas cifras</h2>
      {/* Says what we did, not what we have not done. The previous wording
          ended "Not confirmed in game by us", which is a disclaimer no
          competitor makes and which buries the real signal: that several
          guides were compared and they agree. */}
      <p className="mt-2 text-muted">
        {isCrossChecked(group.evidence)
          ? `Comparado entre ${agreement} guías, que coinciden en esta cifra. Donde alguna discrepa, lo señalamos en la página en lugar de disimularlo.`
          : `Por ahora viene de ${agreement} ${agreement === 1 ? "fuente" : "fuentes"}. La publicamos como cifra de una sola fuente hasta que otra guía la respalde.`}
      </p>
      {conflicts.length > 0 ? (
        <ul className="mt-2 space-y-1 rounded border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-warn">
          {conflicts.map((conflict) => (
            <li key={conflict}>{conflict}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

type BreakdownPart = TrackedGroup["breakdown"][number];

/**
 * What a category's total is made of.
 *
 * Three kinds of row, where a breakdown mixes them. The vehicles list held
 * five classes, a restatement of the 277 that count and a separate 280 that
 * do not, rendered as one flat column of seven numbers — a reader adding
 * them up got 834. Classes now sit together under a line that totals them,
 * and the excluded sets are their own block saying what they are excluded
 * from.
 *
 * A breakdown whose rows carry no role, such as the eighteen card sets, is
 * still one plain list: there is nothing to separate.
 */
export function CategoryBreakdown({
  group,
  heading,
}: {
  group: TrackedGroup;
  /** "What the total is made of" is right for a vehicle count and wrong for
   *  a list of 18 named card sets, which is the page's main content. */
  heading?: string;
}) {
  if (group.breakdown.length === 0) return null;

  const classes = group.breakdown.filter((part) => part.role === "class");
  const excluded = group.breakdown.filter((part) => part.role === "excluded");
  // A row restating the category total is dropped: the heading already
  // carries it, and repeating it in the list is what made the column
  // unaddable in the first place.
  const plain = group.breakdown.filter((part) => part.role === null);

  const classTotal = classes.reduce((acc, part) => acc + (part.total ?? 0), 0);
  const reconciles = classes.length > 0 && classTotal === group.total;

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-section">
        {heading ?? "De qué se compone el total"}
      </h2>

      {classes.length > 0 ? (
        <>
          <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-surface">
            {classes.map((part) => (
              <BreakdownRow key={part.name} part={part} />
            ))}

            {/* The sum, shown rather than left for the reader to do. It is
                also enforced: lib/content-core.ts fails the build if these
                stop adding up to the category total. */}
            {reconciles ? (
              <li className="flex items-baseline justify-between gap-3 bg-surface-2 px-3 py-2 font-medium text-ink">
                <span>En total</span>
                <span className="shrink-0 tabular-nums">{classTotal}</span>
              </li>
            ) : null}
          </ul>

          {excluded.length > 0 ? (
            <>
              <h3 className="mt-6 text-sm font-semibold text-ink">
                Se cuentan aparte y no forman parte de ese total
              </h3>
              <p className="mt-1 text-xs text-muted">
                Según lo reportado, no cuentan para el requisito de{" "}
                {nameInSentence(group.name)}. Aparecen porque existen y
                la gente los busca, no porque se sumen al total de {group.total}.
              </p>
              <ul className="mt-2 divide-y divide-line rounded-card border border-line bg-surface">
                {excluded.map((part) => (
                  <BreakdownRow key={part.name} part={part} />
                ))}
              </ul>
            </>
          ) : null}
        </>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-surface">
          {plain.map((part) => (
            <BreakdownRow key={part.name} part={part} />
          ))}
        </ul>
      )}
    </section>
  );
}

function BreakdownRow({ part }: { part: BreakdownPart }) {
  return (
    <li className="flex items-baseline justify-between gap-3 px-3 py-2">
      {/* The note used to sit inline after the name in small grey text. That
          was fine for "approximate" and wrong once a note became a sentence
          explaining why two guides disagree, which is the useful kind. It
          gets its own line. */}
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span>{displayName(part.name)}</span>
          {part.type ? (
            <span className="rounded border border-line px-1.5 text-[11px] text-muted">
              {cardTypeLabel(part.type)}
            </span>
          ) : null}
        </span>
        {part.note ? (
          <span className="mt-0.5 block text-xs text-muted/80">
            {part.note}
          </span>
        ) : null}
      </span>
      <span className="shrink-0 tabular-nums text-muted">
        {part.total ?? "sin contar"}
      </span>
    </li>
  );
}

export function CategoryTracking({
  group,
  records,
}: {
  group: TrackedGroup;
  /**
   * Where this category's individual records live, once they exist. Vehicles
   * have them; animals and weapons do not yet, and the paragraph below is
   * written for each case rather than claiming the same thing for both.
   */
  records?: { href: string; label: string } | null;
}) {
  if (!group.trackedVia) return null;

  const lower = nameInSentence(group.name);

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-base font-semibold">Cómo llevar la cuenta</h2>
      {records ? (
        <p className="mt-2 text-muted">
          Ahora todos aparecen por su nombre, con las guías que reportan cada
          uno. Esta página es la cifra que pide el requisito del 100%; la lista
          es donde buscas uno concreto.
        </p>
      ) : (
        <p className="mt-2 text-muted">
          Las entradas una a una todavía no están publicadas: nadie tiene una
          lista completa verificada, y no vamos a inventarnos una. Mientras
          tanto, esto se cuenta con su requisito del 100%, donde puedes anotar
          cuántos tienes.
        </p>
      )}

      {records ? (
        <Link
          href={records.href}
          className="mt-1.5 inline-block font-medium text-accent hover:underline"
        >
          {records.label} →
        </Link>
      ) : null}
      <p className="mt-2">
        <Link
          href="/gta-6-100-por-ciento"
          className="font-medium hover:text-accent"
        >
          Llévalo en la página de requisitos del 100% →
        </Link>
      </p>

      {/*
        Where the site does hold individual records, said here.

        A reader who came looking for one named thing and found a count is
        owed somewhere to go.
      */}
      <h3 className="mt-6 text-base font-semibold">
        Qué está listado uno a uno
      </h3>
      <p className="mt-2 text-muted">
        {records
          ? `En otras partes del sitio, estas también nombran cada entrada:`
          : `La cifra de ${lower} es un total, no una lista. Estas son las partes del sitio que sí nombran cada entrada:`}
      </p>
      <ul className="mt-2 space-y-1">
        <li>
          <Link href="/vehiculos" className="font-medium hover:text-accent">
            558 vehículos
          </Link>
          <span className="text-muted">
            {" "}
            (277 modelos base y 281 standout únicos, por su nombre)
          </span>
        </li>
        <li>
          <Link href={PATHS.map} className="font-medium hover:text-accent">
            4102 sitios en el mapa
          </Link>
          <span className="text-muted">
            {" "}
            (con nombre, su barrio y qué tipo de sitio es cada uno)
          </span>
        </li>
        <li>
          <Link href="/cartas" className="font-medium hover:text-accent">
            480 cartas coleccionables
          </Link>
          <span className="text-muted">
            {" "}
            (cada una con indicaciones y cuántas guías coinciden en ellas)
          </span>
        </li>
        <li>
          <Link href={PATHS.missions} className="font-medium hover:text-accent">
            101 misiones de la historia
          </Link>
          <span className="text-muted"> (por capítulo, con guías paso a paso)</span>
        </li>
      </ul>
    </section>
  );
}
