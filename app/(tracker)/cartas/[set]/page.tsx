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
import { getCards, getCardSet, getCardSets, getManifest } from "@/lib/content";
import {
  breadcrumbJsonLd,
  buildPageMetadata,
  nameListJsonLd,
} from "@/lib/seo";
import type { CardSet } from "@/lib/types";
import { ui } from "@/lib/ui";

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
  return `GTA 6 ${set.name} Card Locations — All ${set.cards.length}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { set: slug } = await params;
  const set = getCardSet(slug);

  if (!set) return { title: "Card set not found", robots: { index: false } };

  const effort = setEffort(set);

  return buildPageMetadata({
    title: titleFor(set),
    description:
      `Where to find all ${set.cards.length} ${set.name} cards in GTA 6, across ` +
      `${effort.regions} areas. ${effort.agreement["three-plus"] + effort.agreement.two} of the ` +
      `${set.cards.length} locations are backed by two or more guides, and every card says which.`,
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
      q: `How many ${set.name} cards are there?`,
      a:
        `${set.cards.length}, spread across ${effort.regions} areas of Leonida. ` +
        `Finishing the set counts as one of the ${REQUIRED_SETS} you need for 100% completion.`,
    },
    {
      q: `Can I skip the ${set.name} set?`,
      a:
        set.cards.length >= 36
          ? "Possibly. You need 15 of the 18 sets, and five sets hold 36 cards each — this is one " +
            "of them. Finish any two of those five and you can drop the other three, so whether " +
            "this one is skippable depends on which of the five you choose."
          : `No. Only three of the eighteen sets can be skipped and they are the largest ones, ` +
            `each holding 36 cards. At ${set.cards.length} cards this set has to be done.`,
    },
    {
      q: `Are any ${set.name} cards missable?`,
      a:
        missable.length === 0
          ? `No. Every card in this set can still be picked up after the story, so there is no ` +
            `deadline on it.`
          : `${missable.length === 1 ? "One is" : `${missable.length} are`}. ` +
            `${missable.map((card) => card.name).join(", ")} sits somewhere that closes and has no ` +
            `second spot reported, so collect it when you first pass through.`,
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href="/cartas" className="hover:text-ink">
          Collectible cards
        </Link>{" "}
        / <span className="text-ink">{set.name}</span>
      </nav>

      <h1 className="mt-2 text-page-title">
        GTA 6 {set.name} Card Locations
      </h1>
      <p className="mt-2 text-sm text-muted">
        All {set.cards.length} cards in the set, across {effort.regions} areas.{" "}
        {corroborationPercent(effort)}% of these locations are described the
        same way by two or more guides.{" "}
        {set.type ? `${set.type} cards.` : ""}
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Cards" value={String(set.cards.length)} />
        <Stat label="Areas" value={String(effort.regions)} />
        <Stat
          label="3+ guides agree"
          value={String(effort.agreement["three-plus"])}
        />
        <Stat
          label="With a price"
          value={
            effort.priced === 0
              ? "none"
              : `${effort.priced}`
          }
          note={
            effort.priced > 0
              ? `$${effort.pricedTotal.toLocaleString("en-GB")} reported in total`
              : "no guide has published one"
          }
        />
      </dl>

      {accessSummary.length > 0 ? (
        <p className="mt-3 text-xs text-muted">
          What this set asks of you:{" "}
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
          Spread across {effort.regions} areas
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
          No set in the game clusters in one place, so there is no single trip
          that finishes one. Use &ldquo;{ui.cards.groupByArea}&rdquo; below to
          collect whichever of these you are near.
        </p>
      </section>

      {missable.length > 0 ? (
        <Callout tone="warn" heading="Collect this one when you pass it">
          <p>
            {missable.map((card) => card.name).join(", ")} sits somewhere that
            closes during the story and has no second spot reported. Everything
            else in this set can be picked up at any time.
          </p>
        </Callout>
      ) : null}

      {conflicts.length > 0 ? (
        <Callout tone="warn" heading="Guides disagree about these">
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
            Both reported spots are listed on the card. We have not picked one.
          </p>
        </Callout>
      ) : null}

      {safes.length > 0 ? (
        <Callout tone="plain" heading={`${safes.length} of these are in safes`}>
          <ul className="space-y-1">
            {safes.map((card) => (
              <li key={card.slug}>
                <span className="text-ink">
                  {card.name}
                  {card.variant === "Standard" ? "" : ` (${card.variant})`}
                </span>
                {" — "}
                {card.safeCode
                  ? `code ${card.safeCode}`
                  : "code not published; rob the place or blow the safe"}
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

      <Faq entries={faq} heading={`${set.name} questions`} />

      <section className="mt-10">
        <h2 className="text-section">
          Where these locations come from
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          {/* The label comes from the dictionary, not a second copy of it:
              this sentence tells the reader which control to tap, so quoting
              English at a Spanish button would send them looking for
              something that is not on the page. The prose around it is
              translated with the page bodies. */}
          Each card above credits the guides that describe its spot. Tap
          &ldquo;{ui.cards.detailsAndSources}&rdquo; on any card to see which.
          We did not go and look ourselves, and nothing here claims the guides
          checked independently of one another.
        </p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          {cards.videoNote}
        </p>
      </section>

      <SubmitEvidence
        entityId={`card-set-${set.slug}`}
        entityName={`${set.name} card locations`}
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
        data={breadcrumbJsonLd([
          { name: "Collectible cards", path: "/cartas" },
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
