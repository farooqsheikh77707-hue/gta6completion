import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CardChecklist } from "@/components/CardChecklist";
import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LastVerified } from "@/components/InfoSections";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import {
  accessLabel,
  cardLocation,
  conflictCards,
  corroborationPercent,
  isMissable,
  setEffort,
  setRegions,
  sortAccess,
} from "@/lib/cards";
import { agreementLabel } from "@/lib/agreement";
import { getCards, getCardSet, getCardSets, getManifest } from "@/lib/content";
import { PATHS } from "@/lib/paths";
import {
  buildPageMetadata,
  nameListJsonLd,
} from "@/lib/seo";
import type { CardSet } from "@/lib/types";
import { fill, ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

/**
 * One page per set: the cards, where they are, and how well attested each is.
 *
 * The title carries the agreement count rather than a "100% confirmed" claim,
 * which is the search result we would rather lose than make. It is also the
 * honest version of what the build spec asked for — it wanted
 * "({found}/{total} Confirmed)" in the title, and this data does not support
 * the word.
 */

const REQUIRED_SETS = 15;

type RouteParams = { set: string };

export function generateStaticParams(): RouteParams[] {
  return getCardSets().map((set) => ({ set: set.slug }));
}

/** The static shortcut pages under /cartas own their own segments. */
export const dynamicParams = false;

function titleFor(set: CardSet): string {
  return `Cartas de ${set.name} en GTA 6: las ${set.cards.length} ubicaciones`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { set: slug } = await params;
  const set = getCardSet(slug);

  if (!set) return { title: ui.notFound.title, robots: { index: false } };

  const effort = setEffort(set);

  return buildPageMetadata({
    title: titleFor(set),
    description:
      `Dónde encontrar las ${set.cards.length} cartas de ${set.name} en GTA 6, repartidas por ` +
      `${effort.regions} zonas. ${effort.agreement["three-plus"] + effort.agreement.two} de las ` +
      `${set.cards.length} ubicaciones las respaldan dos guías o más, y cada carta dice cuáles.`,
    path: `/cartas/${set.slug}`,
    indexable: set.cards.length > 0,
  });
}

export default async function CardSetPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { set: slug } = await params;
  const set = getCardSet(slug);

  if (!set) notFound();

  const cards = getCards();
  const manifest = getManifest();
  const effort = setEffort(set);
  const conflicts = conflictCards([set]);
  const missable = set.cards.filter(isMissable);
  const safes = set.cards.filter((card) => card.access.includes("safe"));
  const regions = setRegions(set);
  const others = getCardSets().filter((other) => other.slug !== set.slug);

  const accessSummary = sortAccess(
    (Object.keys(effort.access) as (keyof typeof effort.access)[]).filter(
      (tag) => effort.access[tag] > 0,
    ),
  );

  const faq = [
    {
      q: `¿Cuántas cartas de ${set.name} hay?`,
      a:
        `${set.cards.length}, repartidas por ${effort.regions} zonas de Leonida. ` +
        `Terminar el set cuenta como uno de los ${REQUIRED_SETS} que necesitas para el 100%.`,
    },
    {
      q: `¿Puedo saltarme el set de ${set.name}?`,
      a:
        set.cards.length >= 36
          ? "Puede. Necesitas 15 de los 18 sets, y cinco sets tienen 36 cartas cada uno: este es " +
            "uno de ellos. Termina dos cualesquiera de esos cinco y puedes dejar los otros tres, " +
            "así que si este se puede saltar depende de cuáles cinco elijas."
          : `No. Solo se pueden saltar tres de los dieciocho sets, y son los más grandes, con 36 ` +
            `cartas cada uno. Con ${set.cards.length} cartas, este set hay que hacerlo.`,
    },
    {
      q: `¿Se puede perder alguna carta de ${set.name}?`,
      a:
        missable.length === 0
          ? `No. Todas las cartas de este set se pueden coger también después de la historia, así que no hay ` +
            `deadline on it.`
          : `${missable.length === 1 ? "Una sí" : `${missable.length} sí`}. ` +
            `${missable.map((card) => card.name).join(", ")} está en un sitio que se cierra y no ` +
            `tiene un segundo sitio reportado, así que cógela la primera vez que pases por ahí.`,
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href={PATHS.cards} className="hover:text-ink">
          {ui.nav.links.cards}
        </Link>{" "}
        / <span className="text-ink">{set.name}</span>
      </nav>

      <h1 className="mt-2 text-page-title">
        Cartas de {set.name} en GTA 6: ubicaciones
      </h1>
      <p className="mt-2 text-sm text-muted">
        Las {set.cards.length} cartas del set, repartidas por {effort.regions} zonas.{" "}
        El {corroborationPercent(effort)}% de estas ubicaciones las describen
        igual dos guías o más.
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Cartas" value={String(set.cards.length)} />
        <Stat label="Zonas" value={String(effort.regions)} />
        <Stat
          label={agreementLabel("three-plus")}
          value={String(effort.agreement["three-plus"])}
        />
        <Stat
          label="Con precio"
          value={
            effort.priced === 0
              ? "ninguna"
              : `${effort.priced}`
          }
          note={
            effort.priced > 0
              ? `$${effort.pricedTotal.toLocaleString("en-GB")} reportados en total`
              : "ninguna guía ha publicado uno"
          }
        />
      </dl>

      {accessSummary.length > 0 ? (
        <p className="mt-3 text-xs text-muted">
          Lo que te pide este set:{" "}
          {accessSummary
            .map((tag) => `${effort.access[tag]} × ${accessLabel(tag).toLowerCase()}`)
            .join(", ")}
          .
        </p>
      ) : null}

      {/*
        Where the set is spread, instead of a photograph of it.

        A picture of "the area this set lives in" was the obvious thing to put
        here and the data refused it: no set concentrates anywhere, the busiest
        area in any set holds under a fifth of its cards, and this one spans
        more areas than it has cards. The spread is the fact worth showing, and
        it is what somebody planning a drive is actually asking.
      */}
      <section className="mt-6">
        <h2 className="text-sm font-semibold text-ink">
          Repartidas por {effort.regions} zonas
        </h2>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {regions.map(({ region, cards: count }) => (
            <li
              key={region}
              className="inline-flex items-center gap-1 rounded border border-line px-2 py-0.5 text-xs text-muted"
            >
              {region}
              <span className="tabular-nums text-ink">{count}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">
          {/* Same reason as the quoted label below: this names a control the
              reader has to find, so it reads from the dictionary. */}
          Ningún set del juego se concentra en un solo sitio, así que no hay un
          único viaje que termine uno. Usa &laquo;{ui.cards.groupByArea}&raquo;
          más abajo para coger las que tengas cerca.
        </p>
      </section>

      {missable.length > 0 ? (
        <Callout tone="warn" heading="Cóge esta cuando pases por ahí">
          <p>
            {missable.map((card) => card.name).join(", ")} está en un sitio que
            se cierra durante la historia y no tiene un segundo sitio
            reportado. Todo lo demás de este set se puede coger en cualquier
            momento.
          </p>
        </Callout>
      ) : null}

      {conflicts.length > 0 ? (
        <Callout tone="warn" heading={agreementLabel("conflict")}>
          <ul className="space-y-2">
            {conflicts.map(({ card }) => (
              <li key={card.slug}>
                <Link href={`#${card.slug}`} className="font-medium text-ink hover:underline">
                  {card.name}
                  {card.variant === "Standard" ? "" : ` (${card.variant})`}
                </Link>
                {card.note ? (
                  <span className="block text-muted">{card.note}</span>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="mt-2">
            Los dos sitios reportados están en la carta. No hemos elegido uno.
          </p>
        </Callout>
      ) : null}

      {safes.length > 0 ? (
        <Callout tone="plain" heading={`${safes.length} de estas están en cajas fuertes`}>
          <ul className="space-y-1">
            {safes.map((card) => (
              <li key={card.slug}>
                <span className="text-ink">
                  {card.name}
                  {card.variant === "Standard" ? "" : ` (${card.variant})`}
                </span>
                {" — "}
                {card.safeCode
                  ? `código ${card.safeCode}`
                  : "sin código publicado; atraca el sitio o revienta la caja"}
              </li>
            ))}
          </ul>
        </Callout>
      ) : null}

      <CardChecklist
        set={set}
        guides={cards.guides}
        defaultAvailability={cards.defaultAvailability}
      />

      <Faq path={`/cartas/${set.slug}`} entries={faq} heading={fill(ui.common.questionsAbout, { name: set.name })} />

      <section className="mt-10">
        <h2 className="text-section">De dónde salen estas ubicaciones</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          {/* The label comes from the dictionary, not a second copy of it:
              this sentence tells the reader which control to tap, so quoting
              English at a Spanish button would send them looking for
              something that is not on the page. The prose around it is
              translated with the page bodies. */}
          Cada carta de arriba acredita las guías que describen su sitio. Toca
          &laquo;{ui.cards.detailsAndSources}&raquo; en cualquier carta para ver
          cuáles. Nosotros no hemos ido a mirarlo, y aquí nada dice que esas
          guías lo comprobaran de forma independiente.
        </p>
        {/* `cards.videoNote` used to be printed here. It is a note to
            ourselves about data/cards/videos.csv, written in English, and it
            told readers about a file they cannot see. It stays in the data
            for the build script; it is not page copy. */}
      </section>

      <SubmitEvidence
        entityId={`card-set-${set.slug}`}
        entityName={`${set.name}: ubicaciones de las cartas`}
        path={`/cartas/${set.slug}`}
        contentVersion={manifest.contentVersion}
      />

      <section className="mt-10">
        <h2 className="text-section">Other sets</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {others.map((other) => (
            <li key={other.slug}>
              <Link
                href={`/cartas/${other.slug}`}
                className="inline-flex rounded-card border border-line px-3 py-1.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
              >
                {other.name}{" "}
                <span className="ml-1 tabular-nums opacity-70">
                  {other.cards.length}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={nameListJsonLd(
          titleFor(set),
          `/cartas/${set.slug}`,
          // Spoiler-free wording, matching what the page shows by default.
          set.cards.map(
            (card) =>
              `${card.name}${card.variant === "Standard" ? "" : ` (${card.variant})`} — ${cardLocation(card, false)}`,
          ),
        )}
      />
      <JsonLd
        data={pageGraphJsonLd([
          { name: ui.nav.links.cards, path: PATHS.cards },
          { name: set.name, path: `/cartas/${set.slug}` },
        ])}
      />
    </Container>
  );
}

function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="rounded-card border border-line bg-surface p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 figure text-xl font-medium text-ink">
        {value}
      </dd>
      {note ? <dd className="mt-0.5 text-[11px] text-muted">{note}</dd> : null}
    </div>
  );
}

function Callout({
  tone,
  heading,
  children,
}: {
  tone: "warn" | "plain";
  heading: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`mt-6 rounded-card border p-4 text-sm ${
        tone === "warn"
          ? "border-accent/40 bg-surface-2"
          : "border-line bg-surface-2"
      }`}
    >
      <h2 className="font-semibold text-ink">{heading}</h2>
      <div className="mt-1 text-muted">{children}</div>
    </div>
  );
}
