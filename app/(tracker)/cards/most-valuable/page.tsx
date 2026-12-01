import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LastVerified } from "@/components/InfoSections";
import { cardLocation, cardTotals, mostValuable } from "@/lib/cards";
import { getCards, getManifest } from "@/lib/content";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";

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

const PATH = "/cards/most-valuable";

export async function generateMetadata(): Promise<Metadata> {
  const totals = cardTotals(getCards().sets);

  return buildPageMetadata({
    title: "GTA 6 Most Valuable Collectible Cards — Pawn Shop Prices",
    description:
      `What duplicate collectible cards sell for in GTA 6, for the ${totals.withPrice} of ` +
      `${totals.cards} cards where a guide has published a figure. Selling a duplicate does ` +
      `not cost you any progress.`,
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
      q: "What is the most valuable collectible card in GTA 6?",
      a: dearest
        ? `Of the ${totals.withPrice} cards with a published price, ${dearest.card.name}` +
          `${dearest.card.variant === "Standard" ? "" : ` (${dearest.card.variant})`} is the ` +
          `dearest at $${dearest.card.sellPrice?.toLocaleString("en-GB")}. ` +
          `Prices for the other ${unpriced} cards have not been published, so a higher one may ` +
          `exist.`
        : "No prices have been published yet.",
    },
    {
      q: "Does selling a card remove it from my collection?",
      a:
        "No. You keep the credit for having found it, and you get the money. There is even an " +
        "exploration task, Pawn a Collectible Card, that asks you to sell exactly one.",
    },
    {
      q: "Where do you sell collectible cards?",
      a:
        "Any pawn shop buys them. Only true duplicates are worth selling — a different colour " +
        "of the same character counts as its own card, so check the colour before you hand it " +
        "over.",
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href="/cards" className="hover:text-ink">
          Collectible cards
        </Link>{" "}
        / <span className="text-ink">Prices</span>
      </nav>

      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        GTA 6 most valuable collectible cards
      </h1>
      <p className="mt-2 text-sm text-muted">
        What a pawn shop pays for a duplicate. A guide has published a figure
        for {totals.withPrice} of the {totals.cards} cards; the other{" "}
        {unpriced} have no reported price, and we have not guessed at them.
      </p>

      <div className="mt-5 rounded-card border border-line bg-surface-2 p-4 text-sm">
        <h2 className="font-semibold text-ink">Read these prices carefully</h2>
        <p className="mt-1 text-muted">
          Most of these figures appear in two guides with identical numbers,
          which usually means one source rather than two checks. Each row says
          how well attested its price is. Selling never costs you progress, so
          the worst case of a wrong figure here is disappointment at the
          counter.
        </p>
      </div>

      <section className="mt-8">
        <h2 className="text-section font-bold tracking-tight">
          Dearest first
        </h2>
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
                  href={`/cards/${set.slug}#${card.slug}`}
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
        <h2 className="text-section font-bold tracking-tight">
          The {unpriced} cards with no price
        </h2>
        <p className="mt-2 max-w-2xl text-muted">
          They are not worthless and they are not unknown quantities — nobody
          has published what they sell for. We could fill the gap by assuming a
          price from the cards around them, and that assumption would then get
          quoted back as a fact, so the column stays empty instead. Every card
          on a set page says &ldquo;no price reported&rdquo; where that is the
          case.
        </p>
      </section>

      <Faq entries={faq} heading="Card price questions" />

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Collectible cards", path: "/cards" },
          { name: "Most valuable", path: PATH },
        ])}
      />
    </Container>
  );
}
