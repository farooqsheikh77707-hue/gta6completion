import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LastVerified } from "@/components/InfoSections";
import { cardAvailability, cardLocation, timeLimitedCards } from "@/lib/cards";
import { getCards, getManifest } from "@/lib/content";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";

/**
 * Which cards can actually be lost, and which only look like they can.
 *
 * The distinction is the whole point of the page. Four cards sit in places
 * that shut during the story, which is the kind of fact that gets repeated as
 * "four missable cards" and sends people restarting a playthrough. Three of
 * the four turn up somewhere else afterwards. Saying something is permanently
 * gone when it is not is the costliest mistake in this dataset, so the two
 * groups are separated and the reasoning is shown.
 */

const PATH = "/cards/missable";

export async function generateMetadata(): Promise<Metadata> {
  const entries = timeLimitedCards(getCards().sets);
  const risky = entries.filter((entry) => entry.missable);

  return buildPageMetadata({
    title: "GTA 6 Missable Collectible Cards — What You Can Actually Lose",
    description:
      `${entries.length} collectible cards in GTA 6 sit in places that close during the story, ` +
      `but only ${risky.length} can be lost for good. The rest reappear elsewhere. ` +
      `Here is which is which, and why.`,
    path: PATH,
    indexable: entries.length > 0,
  });
}

export default async function MissableCardsPage() {
  const cards = getCards();
  const manifest = getManifest();
  const entries = timeLimitedCards(cards.sets);
  const risky = entries.filter((entry) => entry.missable);
  const safe = entries.filter((entry) => !entry.missable);

  const faq = [
    {
      q: "Can you miss collectible cards in GTA 6?",
      a:
        risky.length === 0
          ? "No card is known to be permanently missable, though a few sit in places that shut " +
            "during the story and reopen or reappear later."
          : `${risky.length === 1 ? "One card can be" : `${risky.length} cards can be`} lost for ` +
            `the playthrough. ${entries.length} sit in places that close, but the other ` +
            `${safe.length} have a second spot that stays available afterwards.`,
    },
    {
      q: "Do I need to restart if I missed one?",
      a:
        "Almost certainly not. Finishing a set is what 100% asks for, and you only need 15 of " +
        "the 18 sets. A single card lost in one set can be worked around by finishing a " +
        "different set instead.",
    },
    {
      q: "Does selling a card lose it?",
      a:
        "No. Selling a duplicate at a pawn shop keeps the credit in your collection, so nothing " +
        "about selling can cost you completion.",
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href="/cards" className="hover:text-ink">
          Collectible cards
        </Link>{" "}
        / <span className="text-ink">Missable</span>
      </nav>

      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        GTA 6 missable collectible cards
      </h1>
      <p className="mt-2 text-sm text-muted">
        {entries.length} cards sit somewhere that closes during the story. Only{" "}
        {risky.length} of them can actually be lost — the others turn up
        elsewhere afterwards, and this page says which.
      </p>

      {/* The reassurance goes above the warning on purpose: the common case is
          a player who has read "four missable cards" somewhere and is worried
          about a playthrough they have already spent hours on. */}
      <div className="mt-5 rounded-card border border-line bg-surface-2 p-4 text-sm">
        <h2 className="font-semibold text-ink">
          Even losing one does not cost you 100%
        </h2>
        <p className="mt-1 text-muted">
          Completion counts finished sets, not cards, and you need 15 of the 18.
          A card lost in one set can be answered by finishing a different set
          instead. Nobody has to restart over a card.
        </p>
      </div>

      {risky.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-section font-bold tracking-tight">
            Can be lost for the playthrough
          </h2>
          <p className="mt-1 text-sm text-muted">
            Time-limited, with no second spot reported anywhere. Pick{" "}
            {risky.length === 1 ? "it" : "them"} up when you first pass through.
          </p>
          <ul className="mt-3 space-y-2">
            {risky.map(({ entry }) => (
              <li
                key={`${entry.set.slug}-${entry.card.slug}`}
                className="rounded-card border border-accent/40 bg-surface-2 p-3 text-sm"
              >
                <span className="font-medium text-ink">
                  {entry.card.name}
                  {entry.card.variant === "Standard"
                    ? ""
                    : ` (${entry.card.variant})`}
                </span>
                <p className="mt-1 text-muted">
                  <span className="text-ink">{entry.card.region}</span> —{" "}
                  {cardLocation(entry.card, false)}
                </p>
                <p className="mt-1 text-muted">
                  <span className="font-semibold text-ink">When: </span>
                  {cardAvailability(entry.card, false) ??
                    cards.defaultAvailability}
                </p>
                {entry.card.note ? (
                  <p className="mt-1 text-xs text-muted">{entry.card.note}</p>
                ) : null}
                <p className="mt-1 text-xs">
                  <Link
                    href={`/cards/${entry.set.slug}#${entry.card.slug}`}
                    className="text-accent hover:underline"
                  >
                    {entry.set.name}
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {safe.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-section font-bold tracking-tight">
            Looks missable, is not
          </h2>
          <p className="mt-1 text-sm text-muted">
            These sit in places that close, but each has a second reported spot
            that stays available. Worth grabbing early anyway — the backup is
            usually further away.
          </p>
          <ul className="mt-3 space-y-2">
            {safe.map(({ entry }) => (
              <li
                key={`${entry.set.slug}-${entry.card.slug}`}
                className="rounded-card border border-line bg-surface p-3 text-sm"
              >
                <span className="font-medium text-ink">
                  {entry.card.name}
                  {entry.card.variant === "Standard"
                    ? ""
                    : ` (${entry.card.variant})`}
                </span>
                {entry.card.spawns.length > 1 ? (
                  <ul className="mt-1 space-y-0.5 text-muted">
                    {entry.card.spawns.map((spawn) => (
                      <li key={spawn.no}>
                        {spawn.kind === "primary" ? "Main: " : "Backup: "}
                        {spawn.safeLocation ?? spawn.location}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-muted">
                    {cardLocation(entry.card, false)}
                  </p>
                )}
                {entry.card.note ? (
                  <p className="mt-1 text-xs text-muted">{entry.card.note}</p>
                ) : null}
                <p className="mt-1 text-xs">
                  <Link
                    href={`/cards/${entry.set.slug}#${entry.card.slug}`}
                    className="text-accent hover:underline"
                  >
                    {entry.set.name}
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-10 text-sm">
        <h2 className="text-section font-bold tracking-tight">
          How we decided which is which
        </h2>
        <p className="mt-2 max-w-2xl text-muted">
          A card counts as losable when its location is time-limited and no
          guide reports a second place to find it. That rule is applied to the
          data rather than written down per card, so a backup spot added in a
          future revision moves the card out of the warning list on its own.
          Where a guide calls a backup &ldquo;reported but unconfirmed&rdquo;,
          the card&rsquo;s own note says so.
        </p>
        <p className="mt-2 max-w-2xl text-muted">
          There is a wider missables list covering missions, activities and
          trophies as well —{" "}
          <Link href="/missables" className="text-accent hover:underline">
            everything in GTA 6 that can be permanently lost
          </Link>
          .
        </p>
      </section>

      <Faq entries={faq} heading="Missable card questions" />

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Collectible cards", path: "/cards" },
          { name: "Missable", path: PATH },
        ])}
      />
    </Container>
  );
}
