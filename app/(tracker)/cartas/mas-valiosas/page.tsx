import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LastVerified } from "@/components/InfoSections";
import { cardLocation, cardTotals, mostValuable } from "@/lib/cards";
import { getCards, getManifest } from "@/lib/content";
import { cardSetPath, PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import { ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

/**
 * What a pawn shop pays for a duplicate, for the cards where that is known.
 *
 * 92 of the 480 have a published figure. The other 388 are not estimated from
 * their neighbours, not interpolated from variant colour, and not left to look
 * like zero — the page states the gap in its first paragraph, because a
 * "most valuable cards" list that quietly covers a fifth of the set while
 * implying it covers all of it is the kind of page this site exists to be an
 * alternative to.
 */

const PATH = PATHS.cardsMostValuable;

export async function generateMetadata(): Promise<Metadata> {
  const totals = cardTotals(getCards().sets);

  return buildPageMetadata({
    title: "Las cartas más valiosas de GTA 6: precios en la casa de empeños",
    description:
      `Por cuánto se venden las cartas coleccionables repetidas de GTA 6, para las ${totals.withPrice} ` +
      `de ${totals.cards} cartas con una cifra publicada por alguna guía. Vender un duplicado no ` +
      `te cuesta nada de progreso.`,
    path: PATH,
    indexable: totals.withPrice > 0,
  });
}

export default async function MostValuableCardsPage() {
  const cards = getCards();
  const manifest = getManifest();
  const totals = cardTotals(cards.sets);
  const priced = mostValuable(cards.sets);
  const unpriced = totals.cards - totals.withPrice;

  const dearest = priced[0];

  const faq = [
    {
      q: "¿Cuál es la carta coleccionable más valiosa de GTA 6?",
      a: dearest
        ? `De las ${totals.withPrice} cartas con precio publicado, la más cara es ${dearest.card.name}` +
          `${dearest.card.variant === "Standard" ? "" : ` (${dearest.card.variant})`}, a ` +
          `$${dearest.card.sellPrice?.toLocaleString("en-GB")}. ` +
          `Los precios de las otras ${unpriced} cartas no se han publicado, así que puede haber ` +
          `alguna más cara.`
        : "Todavía no se ha publicado ningún precio.",
    },
    {
      q: "¿Vender una carta la quita de mi colección?",
      a:
        "No. Te quedas con el crédito de haberla encontrado y además te llevas el dinero. Hay " +
        "incluso una tarea de exploración, Pawn a Collectible Card, que te pide vender " +
        "exactamente una.",
    },
    {
      q: "¿Dónde se venden las cartas coleccionables?",
      a:
        "Cualquier casa de empeños las compra. Solo vale la pena vender duplicados de verdad: un " +
        "color distinto del mismo personaje cuenta como otra carta, así que mira el color antes " +
        "de entregarla.",
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href={PATHS.cards} className="hover:text-ink">
          {ui.nav.links.cards}
        </Link>{" "}
        / <span className="text-ink">Precios</span>
      </nav>

      <h1 className="mt-2 text-page-title">
        Las cartas coleccionables más valiosas de GTA 6
      </h1>
      <p className="mt-2 text-sm text-muted">
        Lo que paga una casa de empeños por un duplicado. Alguna guía ha
        publicado una cifra para {totals.withPrice} de las {totals.cards}
        {" "}cartas; las otras {unpriced} no tienen precio reportado, y no lo
        hemos adivinado.
      </p>

      <div className="mt-5 rounded-card border border-line bg-surface-2 p-4 text-sm">
        <h2 className="font-semibold text-ink">Léete estos precios con cuidado</h2>
        <p className="mt-1 text-muted">
          La mayoría de estas cifras aparecen en dos guías con números idénticos, lo
          que suele querer decir una fuente y no dos comprobaciones. Cada fila
          dice qué respaldo tiene su precio. Vender nunca te cuesta progreso,
          así que lo peor que puede pasar con una cifra equivocada es una
          decepción en el mostrador.
        </p>
      </div>

      <section className="mt-8">
        <h2 className="text-section">Las más caras primero</h2>
        <ul className="mt-3 space-y-2">
          {priced.map(({ set, card }) => (
            <li
              key={`${set.slug}-${card.slug}`}
              className="rounded-card border border-line bg-surface p-3 text-sm"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium text-ink">
                  {card.name}
                  {card.variant === "Standard" ? "" : ` (${card.variant})`}
                </span>
                <span className="font-display text-lg font-semibold tabular-nums text-accent-2">
                  ${card.sellPrice?.toLocaleString("en-GB")}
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
                {card.priceNote ? ` · ${card.priceNote}` : ""}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 text-sm">
        <h2 className="text-section">
          Las {unpriced} cartas sin precio
        </h2>
        <p className="mt-2 max-w-2xl text-muted">
          No valen cero ni son un misterio: nadie ha publicado por cuánto se
          venden. Podríamos rellenar el hueco suponiendo un precio a partir de
          las cartas de al lado, y esa suposición acabaría citándose como un
          dato, así que el precio se queda vacío. En la página de cada set, una
          carta sin precio publicado no muestra ninguna cifra, y esas van al
          final cuando ordenas por precio.
        </p>
      </section>

      <Faq path={PATH} entries={faq} heading="Preguntas sobre el precio de las cartas" />

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: ui.nav.links.cards, path: PATHS.cards },
          { name: "Las más valiosas", path: PATH },
        ])}
      />
    </Container>
  );
}
