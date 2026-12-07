import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LastVerified } from "@/components/InfoSections";
import { cardLocation, cardsInSafes, safeCodes } from "@/lib/cards";
import { getCards, getManifest } from "@/lib/content";
import { cardSetPath, PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import { ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

/**
 * The cards locked in safes, and the three codes anybody has published.
 *
 * Small, high-intent, and generated from the same data as the set pages, so a
 * code corrected in the CSV is corrected here. Server-rendered, so the card
 * text is always the spoiler-free wording: there is no reader setting to
 * consult on a statically built page, and softening one sentence is the
 * cheaper error.
 */

const PATH = PATHS.cardsSafeCodes;

export async function generateMetadata(): Promise<Metadata> {
  const locked = cardsInSafes(getCards().sets);
  const known = safeCodes(getCards().sets);

  return buildPageMetadata({
    title: "Códigos de cajas fuertes de GTA 6 y cartas con candado",
    description:
      `En GTA 6 hay ${locked.length} cartas coleccionables encerradas en cajas fuertes. ` +
      `Se han publicado ${known.length} códigos; las demás hay que forzarlas. ` +
      `Cada carta dice a qué set pertenece.`,
    path: PATH,
    indexable: locked.length > 0,
  });
}

export default async function SafeCodesPage() {
  const cards = getCards();
  const manifest = getManifest();
  const locked = cardsInSafes(cards.sets);
  const withCode = locked.filter(({ card }) => card.safeCode !== null);
  const withoutCode = locked.filter(({ card }) => card.safeCode === null);

  const faq = [
    {
      q: "¿Cuántos códigos de cajas fuertes de GTA 6 se conocen para las cartas?",
      a:
        `${withCode.length}. Las otras ${withoutCode.length} cartas que están en cajas fuertes no ` +
        `tienen combinación publicada, así que o encuentras el código en el mundo —algunos están ` +
        `escritos en postales o te los da un personaje— o fuerzas la caja.`,
    },
    {
      q: "¿Cambian los códigos de las cajas fuertes entre partidas?",
      a:
        "No. Las ubicaciones de las cartas y las cajas fuertes que las guardan son fijas, así " +
        "que un código que le funciona a una persona le funciona a todas. Nada de la colección " +
        "de cartas es aleatorio.",
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href={PATHS.cards} className="hover:text-ink">
          {ui.nav.links.cards}
        </Link>{" "}
        / <span className="text-ink">Cajas fuertes</span>
      </nav>

      <h1 className="mt-2 text-page-title">
        Códigos de cajas fuertes de GTA 6
      </h1>
      <p className="mt-2 text-sm text-muted">
        Hay {locked.length} cartas coleccionables dentro de cajas fuertes.{" "}
        {withCode.length} tienen una combinación que alguien ha publicado; las
        demás se abren de otra manera.
      </p>

      {withCode.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-section">Códigos publicados</h2>
          <ul className="mt-3 space-y-2">
            {withCode.map(({ set, card }) => (
              <li
                key={`${set.slug}-${card.slug}`}
                className="rounded-card border border-line bg-surface p-3 text-sm"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium text-ink">
                    {card.name}
                    {card.variant === "Standard" ? "" : ` (${card.variant})`}
                  </span>
                  <span className="font-display text-lg font-semibold tabular-nums text-accent">
                    {card.safeCode}
                  </span>
                </div>
                <p className="mt-1 text-muted">
                  <span className="text-ink">{card.region}</span> —{" "}
                  {cardLocation(card, false)}
                </p>
                <p className="mt-1 text-xs text-muted">
                  <Link
                    href={`${cardSetPath(set.slug)}#${card.slug}`}
                    className="text-accent hover:underline"
                  >
                    {set.name}
                  </Link>
                  {card.note ? ` · ${card.note}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {withoutCode.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-section">
            En una caja fuerte, sin código publicado
          </h2>
          <p className="mt-1 text-sm text-muted">
            Nadie ha publicado una combinación para estas. Algunas cajas
            fuertes sueltan su código en otro sitio del mundo; otras hay que
            forzarlas.
          </p>
          <ul className="mt-3 space-y-2">
            {withoutCode.map(({ set, card }) => (
              <li
                key={`${set.slug}-${card.slug}`}
                className="rounded-card border border-line bg-surface p-3 text-sm"
              >
                <span className="font-medium text-ink">
                  {card.name}
                  {card.variant === "Standard" ? "" : ` (${card.variant})`}
                </span>
                <p className="mt-1 text-muted">
                  <span className="text-ink">{card.region}</span> —{" "}
                  {cardLocation(card, false)}
                </p>
                <p className="mt-1 text-xs">
                  <Link
                    href={`${cardSetPath(set.slug)}#${card.slug}`}
                    className="text-accent hover:underline"
                  >
                    {set.name}
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Faq path={PATH} entries={faq} heading="Preguntas sobre los códigos de las cajas fuertes" />

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: ui.nav.links.cards, path: PATHS.cards },
          { name: "Códigos de cajas fuertes", path: PATH },
        ])}
      />
    </Container>
  );
}
