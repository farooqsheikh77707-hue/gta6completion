import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LastVerified } from "@/components/InfoSections";
import { cardLocation, cardsInSafes, safeCodes } from "@/lib/cards";
import { getCards, getManifest } from "@/lib/content";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";

/**
 * The cards locked in safes, and the three codes anybody has published.
 *
 * Small, high-intent, and generated from the same data as the set pages, so a
 * code corrected in the CSV is corrected here. Server-rendered, so the card
 * text is always the spoiler-free wording: there is no reader setting to
 * consult on a statically built page, and softening one sentence is the
 * cheaper error.
 */

const PATH = "/cards/safe-codes";

export async function generateMetadata(): Promise<Metadata> {
  const locked = cardsInSafes(getCards().sets);
  const known = safeCodes(getCards().sets);

  return buildPageMetadata({
    title: "GTA 6 Collectible Card Safe Codes & Locked Cards",
    description:
      `${locked.length} collectible cards in GTA 6 are locked in safes. ` +
      `${known.length} safe codes have been published; the rest have to be forced. ` +
      `Every card says which set it belongs to.`,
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
      q: "How many GTA 6 safe codes are known for collectible cards?",
      a:
        `${withCode.length}. The other ${withoutCode.length} cards in safes have no published ` +
        `combination, so you either find the code in the world — some are written on postcards ` +
        `or given by a character — or force the safe open.`,
    },
    {
      q: "Do safe codes change between playthroughs?",
      a:
        "No. Card locations and the safes holding them are fixed, so a code that works for one " +
        "player works for everyone. Nothing about the card collection is randomised.",
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href="/cards" className="hover:text-ink">
          Collectible cards
        </Link>{" "}
        / <span className="text-ink">Safes</span>
      </nav>

      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        GTA 6 card safe codes
      </h1>
      <p className="mt-2 text-sm text-muted">
        {locked.length} collectible cards sit inside safes.{" "}
        {withCode.length} of them have a combination somebody has published —
        the rest you open another way.
      </p>

      {withCode.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-section font-bold tracking-tight">
            Published codes
          </h2>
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
                    href={`/cards/${set.slug}#${card.slug}`}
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
          <h2 className="text-section font-bold tracking-tight">
            In a safe, no published code
          </h2>
          <p className="mt-1 text-sm text-muted">
            Nobody has published a combination for these. Some safes give up
            their code elsewhere in the world; others have to be forced.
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
                    href={`/cards/${set.slug}#${card.slug}`}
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

      <Faq entries={faq} heading="Safe code questions" />

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Collectible cards", path: "/cards" },
          { name: "Safe codes", path: PATH },
        ])}
      />
    </Container>
  );
}
