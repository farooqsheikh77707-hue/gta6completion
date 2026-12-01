import type { Metadata } from "next";
import Link from "next/link";

import { CardPlanner } from "@/components/CardPlanner";
import { CardSetGrid } from "@/components/CardSetGrid";
import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LandmarkPhoto } from "@/components/LandmarkPhoto";
import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { getCards, getManifest, getRequirementGroups } from "@/lib/content";
import { cardTotals, trophyPlan } from "@/lib/cards";
import {
  breadcrumbJsonLd,
  buildPageMetadata,
  nameListJsonLd,
} from "@/lib/seo";

/**
 * The card hub: what the collection actually asks of you, then every set.
 *
 * Deliberately a separate URL from /collectibles/collectible-card-sets rather
 * than a replacement for it. That page answers "what are the eighteen sets and
 * which can I skip", which is the question the 100% requirement poses, and it
 * keeps its rankings in search. This one answers "where is each of the 480
 * cards", which is a different search and a different job. Each links to the
 * other.
 */

const REQUIRED_SETS = 15;
const TROPHY_SETS = 3;

const PATH = "/cards";

function title(cards: number): string {
  return `All ${cards} GTA 6 Collectible Cards — Locations & Checklist`;
}

export async function generateMetadata(): Promise<Metadata> {
  const totals = cardTotals(getCards().sets);

  return buildPageMetadata({
    title: title(totals.cards),
    description:
      `Where to find every one of the ${totals.cards} collectible cards in GTA 6, ` +
      `across all ${totals.sets} sets. Each location says how many guides agree on it, ` +
      `and you only need ${REQUIRED_SETS} sets for 100%.`,
    path: PATH,
    // Earns indexing on its own: 480 locations, each one credited.
    indexable: totals.cards > 0,
  });
}

export default async function CardsHubPage() {
  const cards = getCards();
  const manifest = getManifest();
  const totals = cardTotals(cards.sets);
  const trophy = trophyPlan(cards.sets, TROPHY_SETS);

  const requirement = getRequirementGroups()
    .flatMap((group) => group.requirements)
    .find((each) => each.id === "r-card-sets" && each.status === "active");

  const faq = [
    {
      q: "How many collectible cards are there in GTA 6?",
      a:
        `There are ${totals.cards} cards across ${totals.sets} sets. You do not need all of ` +
        `them: 100% completion asks you to finish ${REQUIRED_SETS} sets, which can be done with ` +
        `372 cards if you skip the right ones.`,
    },
    {
      q: "Which card sets can I skip?",
      a:
        "Three of the eighteen. Five sets hold 36 cards each — the largest there are — so " +
        "finish any two of those five and drop the other three. The remaining thirteen sets " +
        "have to be done whichever route you take.",
    },
    {
      q: "Can I sell a card without losing progress?",
      a:
        "Yes. Selling a duplicate at a pawn shop keeps the credit in your collection and pays " +
        "you for the card. There is also an exploration task, Pawn a Collectible Card, that " +
        "needs exactly one card sold and no finished set.",
    },
    {
      q: "Are any collectible cards missable?",
      a:
        totals.missable === 0
          ? "No card is known to be permanently missable."
          : `${totals.missable === 1 ? "One card is" : `${totals.missable} cards are`} at risk. ` +
            `Four sit in places that close during the story, but three of those four turn up ` +
            `somewhere else afterwards, so only ${totals.missable} can actually be lost for the ` +
            `playthrough.`,
    },
    {
      q: "How do you know where the cards are?",
      a:
        `Every location is compiled from published guides and credited on the card. ` +
        `${totals.threePlus} of the ${totals.cards} are described the same way by three or more ` +
        `guides, ${totals.two} by two and ${totals.one} by one. ${totals.conflicts} are ` +
        `disputed, and those say so rather than picking a side.`,
    },
  ];

  return (
    <Container width="content">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        All {totals.cards} GTA 6 Collectible Cards
      </h1>
      <p className="mt-2 text-sm text-muted">
        Where every card sits, how many guides agree on it, and which sets you
        can skip. You need {REQUIRED_SETS} of the {totals.sets} sets for 100%
        completion — not all {totals.cards} cards.
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Cards located" value={String(totals.cards)} />
        <Stat label="Sets" value={String(totals.sets)} />
        <Stat
          label="Sets needed for 100%"
          value={String(requirement?.required ?? REQUIRED_SETS)}
        />
        <Stat
          label="Cards on the short route"
          value="372"
          note="skipping three of the five biggest sets"
        />
      </dl>

      {/*
        How well attested the whole dataset is, in one line, before any of it
        is used. A reader deciding whether to trust 480 locations should not
        have to tap into a card to find out that 97 of them rest on a single
        guide.
      */}
      <div className="mt-4 rounded-card border border-line bg-surface-2 p-4 text-sm">
        <h2 className="font-semibold text-ink">How solid is this?</h2>
        <p className="mt-1 text-muted">
          {totals.threePlus} of the {totals.cards} locations are described the
          same way by three or more guides, {totals.two} by two, and{" "}
          {totals.one} by a single guide. {totals.conflicts} are disputed and
          show both reported spots. Nothing here says &ldquo;confirmed&rdquo;:
          several guides agreeing is not several people checking, and we cannot
          tell from the outside which it was.
        </p>
      </div>

      {/* The guide tells readers to search indoors and that duplicates sell at
          pawn shops. These are what those two sentences look like. */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <LandmarkPhoto
          place="place-cipher-mall"
          context="searching shops for cards"
        />
        <LandmarkPhoto
          place="place-pawn-and-gun"
          context="selling duplicate cards"
        />
      </div>

      <CardPlanner sets={cards.sets} required={REQUIRED_SETS} />

      {/*
        The trophy, stated as two named sets plus a choice.

        The first version of this listed every set at or below the boundary and
        read "the smallest are these 12, of which any 3 will do" — true, and a
        wall of twelve links. Two sets really are the smallest; the third is
        any one of the ten that tie, which belongs behind a disclosure rather
        than in the sentence.
      */}
      <section className="mt-10">
        <h2 className="text-section font-bold tracking-tight">
          The quickest trophy
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Don&rsquo;t Touch My Deck needs {TROPHY_SETS} finished sets, and they
          all count toward the {REQUIRED_SETS} you need anyway. The cheapest
          are{" "}
          {trophy.definite.map((set, index) => (
            <span key={set.slug}>
              {index > 0 ? (index === trophy.definite.length - 1 ? " and " : ", ") : ""}
              <Link
                href={`/cards/${set.slug}`}
                className="text-accent hover:underline"
              >
                {set.name}
              </Link>{" "}
              ({set.cards} cards)
            </span>
          ))}
          {trophy.choice.length > 0 ? (
            <>
              , then any {trophy.chooseFromChoice === 1 ? "one" : trophy.chooseFromChoice} of
              the {trophy.choice.length} sets holding {trophy.choice[0].cards}
            </>
          ) : null}
          . That is{" "}
          <strong className="font-semibold text-ink">
            {trophy.cards} cards
          </strong>{" "}
          for a trophy, and every one of them counts toward 100% as well.
        </p>

        {trophy.choice.length > 0 ? (
          <details className="mt-3 rounded-card border border-line bg-surface p-3 text-sm">
            <summary className="cursor-pointer font-medium text-ink">
              The {trophy.choice.length} sets at {trophy.choice[0].cards} cards
            </summary>
            <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-muted">
              {trophy.choice.map((set) => (
                <li key={set.slug}>
                  <Link
                    href={`/cards/${set.slug}`}
                    className="text-accent hover:underline"
                  >
                    {set.name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <CardSetGrid sets={cards.sets} required={REQUIRED_SETS} />

      <section className="mt-10">
        <h2 className="text-section font-bold tracking-tight">
          Shortcuts worth having
        </h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          <ShortcutCard
            href="/cards/safe-codes"
            title="Cards in safes"
            blurb={`${totals.safeCodes} published safe codes, and the other locked cards that need one.`}
          />
          <ShortcutCard
            href="/cards/missable"
            title="Cards you can miss"
            blurb="The four time-limited spots, and which three come back afterwards."
          />
          <ShortcutCard
            href="/cards/most-valuable"
            title="Dearest duplicates"
            blurb={`What a pawn shop pays, for the ${totals.withPrice} cards where a guide published a figure.`}
          />
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-section font-bold tracking-tight">
          Where these locations come from
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">{cards.provenance}</p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          The {cards.guides.length} publications credited across these pages:{" "}
          {cards.guides.map((guide) => guide.label).join(", ")}.
        </p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          The eighteen sets are also tracked as part of 100% completion, where
          they count as finished sets rather than individual cards —{" "}
          <Link
            href="/collectibles/collectible-card-sets"
            className="text-accent hover:underline"
          >
            see the set-by-set breakdown
          </Link>
          .
        </p>
      </section>

      {/* Faq renders its own FAQPage markup from this same array, so there is
          no second copy of it below. */}
      <Faq entries={faq} heading="Questions people ask about the cards" />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={nameListJsonLd(
          title(totals.cards),
          PATH,
          cards.sets.map((set) => set.name),
        )}
      />
      <JsonLd data={breadcrumbJsonLd([{ name: "Collectible cards", path: PATH }])} />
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
      <dd className="mt-0.5 font-display text-xl font-semibold tabular-nums text-ink">
        {value}
      </dd>
      {note ? <dd className="mt-0.5 text-[11px] text-muted">{note}</dd> : null}
    </div>
  );
}

function ShortcutCard({
  href,
  title: cardTitle,
  blurb,
}: {
  href: string;
  title: string;
  blurb: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="block h-full rounded-card border border-line bg-surface p-4 transition-colors hover:border-accent"
      >
        <span className="font-medium text-ink">{cardTitle}</span>
        <span className="mt-1 block text-xs text-muted">{blurb}</span>
      </Link>
    </li>
  );
}
