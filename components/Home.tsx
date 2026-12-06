import Image from "next/image";
import Link from "next/link";

import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/Icon";

/**
 * The homepage's static furniture. Server components on purpose: none of this
 * is interactive, so none of it should cost the visitor any JavaScript.
 *
 * Every number is passed in from the content bundle by the page. Nothing here
 * hardcodes a count, because a stale figure on the homepage is the most
 * visible kind of wrong.
 */

/* -------------------------------------------------------------------------- */
/* Hero                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * There is artwork here now.
 *
 * It used to be typographic, with a note saying the brief wanted "large
 * cinematic Leonida artwork" and we had none we were entitled to use. That
 * stopped being true: the gtadb.org photo set is CC BY 4.0, and it contains
 * a 3840-wide capture of the Vice City sign at sunset — a landmark sign,
 * which is the one subject that reads as an establishing shot for a whole
 * site rather than a picture of somewhere in particular.
 *
 * The photo is beside the text, not behind it, and that is the second
 * attempt.
 *
 * The first put it full-bleed behind everything under a 90% scrim. The scrim
 * was solved rather than guessed — worst case a pure white pixel, find the
 * alpha where every foreground colour still clears AA — and it was correct
 * and useless. A screenshot of the deployed page showed the sign crushed to
 * near-black: the letters that were the entire reason for choosing the
 * photograph could not be made out.
 *
 * Lowering the scrim does not help, and the arithmetic says why. The AA
 * bound caps how bright the backdrop behind text may be, so a lighter scrim
 * forces a correspondingly darker image and the composite lands in the same
 * narrow range either way. 90% over the untouched photo and 70% over one
 * capped at 42% grey produce the same wall. There is no setting that shows a
 * photograph properly underneath readable text.
 *
 * So the text moved off it. In a two-column hero nothing overlays the image,
 * its contrast constraint disappears, and it can be shown at full strength —
 * which also happens to be what the design review asked for: an atmospheric
 * background that does not compete with the content. Below the large
 * breakpoint the columns stack, and the photo sits under the buttons rather
 * than behind them.
 *
 * It stops being decoration at that point, so it takes real alt text.
 *
 * The two gradient tokens still do their work: the night gradient is the
 * section's background and the sunset gradient the rule along the bottom.
 */
export function Hero({ children }: { children?: React.ReactNode }) {
  return (
    <section
      className="relative isolate -mx-4 overflow-hidden border-b border-line px-4"
      style={{ backgroundImage: "var(--gradient-night)" }}
    >
      <div className="mx-auto w-full max-w-content py-12 md:py-16">
        <div className="gap-10 lg:grid lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)] lg:items-center">
          <div>
        {/* The eyebrow is set in the body face, not the display serif: a
            12px serif tracked out to 0.2em loses its serifs entirely and
            just looks like a slightly wrong sans. */}
        <p className="text-xs font-semibold tracking-[0.2em] text-accent-2 uppercase">
          Completion Atlas
        </p>

        {/*
          The h1 keeps the phrase people actually search for. The brief's
          hero line, "Explore Leonida. Discover everything.", is the tagline
          below it rather than the heading: this is the highest-intent page
          on the site, and trading its h1 keyword for a slogan would be a
          real SEO regression on the one page that can least afford it. The
          brief's own performance-and-SEO section asks for exactly that
          caution.
        */}
        {/* Non-breaking space: in the two-column hero the line broke between
            "GTA" and "6", which reads as a typo at a glance. Seen in a
            screenshot, not in the markup. */}
        {/* No font-bold and no tracking-tight: the display face has one
            weight, and it is already tightly fitted. Both were written for a
            grotesk. */}
        <h1 className="mt-3 max-w-3xl text-hero text-balance">
          The complete GTA&nbsp;6 100% completion tracker and world database
        </h1>

        {/* Italic, which is the one bit of flourish in the system. A serif
            italic reads as a byline under a headline, which is what this is. */}
        <p className="mt-4 font-display text-xl text-accent italic md:text-2xl">
          Explore Leonida. Discover everything.
        </p>

        <p className="mt-3 max-w-2xl text-base text-muted">
          The world database, interactive map and completion companion for
          GTA&nbsp;6. Free, no signup, spoiler-free by default, and saved in
          this browser.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <HeroAction href="/map" tone="primary">
            Explore the map
          </HeroAction>
          <HeroAction href="/gta-6-100-por-ciento">
            Start the 100% tracker
          </HeroAction>
          <HeroAction href="/catalogue">Browse the database</HeroAction>
        </div>

        {/* Desktop only: a phone has no Ctrl key, and the screenshot at
            390px showed this sitting under the buttons telling a thumb to
            press one. The search button in the header is the mobile path. */}
        <p className="mt-4 hidden text-xs text-muted md:block">
          Or press{" "}
          <kbd className="rounded border border-line-strong px-1.5 py-0.5">
            Ctrl
          </kbd>{" "}
          <kbd className="rounded border border-line-strong px-1.5 py-0.5">
            K
          </kbd>{" "}
          to search everything.
        </p>

          </div>

          {/*
            Not decoration any more: nothing sits on top of it, so it is
            shown at full strength and described properly. Width and height
            are the file's own, so the space is reserved before it loads.
          */}
          <figure className="mt-10 lg:mt-0">
            <Image
              src="/landmarks/hero-vice-city.jpg"
              alt="The Vice City sign at sunset: giant weathered letters lit from below, palms silhouetted behind them, and a passenger jet passing low overhead."
              width={1600}
              height={900}
              priority
              sizes="(max-width: 1024px) 100vw, 34rem"
              className="w-full rounded-card border border-line object-cover"
            />

            {/* CC BY asks for credit, and it belongs with the picture. */}
            <figcaption className="mt-2 text-[11px] text-muted">
              Vice City sign, photographed by{" "}
              <a
                href="https://map.gtadb.org"
                rel="nofollow noopener"
                target="_blank"
                className="underline hover:text-ink"
              >
                gtadb.org
              </a>{" "}
              under{" "}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                rel="noopener license"
                target="_blank"
                className="underline hover:text-ink"
              >
                CC BY 4.0
              </a>
              .
            </figcaption>
          </figure>
        </div>

        {children}
      </div>

      {/* The brief's sunset gradient, as a hero accent. Carries no text, so
          it needs no contrast of its own. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-0.5"
        style={{ backgroundImage: "var(--gradient-sunset)" }}
      />
    </section>
  );
}

function HeroAction({
  href,
  children,
  tone,
}: {
  href: string;
  children: React.ReactNode;
  tone?: "primary";
}) {
  // Dark text on coral, never white: white on this coral is 2.84 and fails.
  // See docs/ui-ux/design-system.md.
  const classes =
    tone === "primary"
      ? "bg-accent text-bg hover:bg-accent-strong"
      : "border border-line-strong text-ink hover:border-accent hover:text-accent";

  return (
    <Link
      href={href}
      className={`row-tap flex items-center rounded-card px-4 text-sm font-medium transition-colors ${classes}`}
    >
      {children}
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* The three completion systems                                               */
/* -------------------------------------------------------------------------- */

export type SystemCard = {
  href: string;
  label: string;
  count: number;
  unit: string;
  what: string;
};

/**
 * Three systems, three cards, never one number.
 *
 * This is the site's central editorial rule and the homepage is where it is
 * easiest to break: a single headline percentage would be more satisfying and
 * would be a lie, because the in-game checklist, our own catalogue and the
 * platform trophies measure different things and do not sum.
 */
export function ThreeSystems({ cards }: { cards: SystemCard[] }) {
  return (
    <section className="mt-10">
      <h2 className="text-section">
        Three different totals, kept apart
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        These measure different things and deliberately never combine into one
        percentage. Mixing them is the most common mistake on other checklists.
      </p>

      <ul className="mt-5 grid gap-3 sm:grid-cols-3">
        {cards.map((card) => (
          <li key={card.href}>
            <Link
              href={card.href}
              className="flex h-full flex-col rounded-card border border-line bg-surface p-4 transition-colors hover:border-line-strong"
            >
              <span className="figure text-3xl font-bold">
                {card.count}
              </span>
              <span className="mt-0.5 text-xs text-muted">{card.unit}</span>
              <span className="mt-3 font-medium text-ink">{card.label}</span>
              <span className="mt-1 text-sm text-muted">{card.what}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Database grid                                                              */
/* -------------------------------------------------------------------------- */

export type DatabaseEntry = {
  href: string;
  title: string;
  blurb: string;
  /** Null where we hold no per-item records, which is said out loud. */
  count: number | null;
  unit?: string;
  icon: IconName;
};

/**
 * The card database, given its own band above the grid.
 *
 * It is the largest single dataset on the site and the newest, and inside a
 * six-tile grid it would read as one more category. It is also the clearest
 * answer to "what does this site have that the others do not": the rival
 * guides list the eighteen sets, and this lists the 480 cards inside them
 * with how well each location is attested.
 *
 * The agreement figures are in the band rather than a "100% accurate" claim
 * because they are the differentiator. Every number is passed in.
 */
export function CardsFeature({
  cards,
  sets,
  threePlus,
  two,
  one,
  shortRoute,
}: {
  cards: number;
  sets: number;
  threePlus: number;
  two: number;
  one: number;
  /** Cards needed if the three largest skippable sets are dropped. */
  shortRoute: number;
}) {
  return (
    <section className="mt-10">
      <div
        className="rounded-card border border-accent/30 p-5 sm:p-6"
        style={{ backgroundImage: "var(--gradient-night)" }}
      >
        <p className="font-display text-xs font-medium tracking-[0.18em] text-accent-2 uppercase">
          New in the database
        </p>

        <h2 className="mt-2 text-section">
          All {cards} collectible cards, with directions to each one
        </h2>

        <p className="mt-2 max-w-2xl text-sm text-muted">
          Every card in all {sets} sets: the area, the building and the shelf,
          plus what a pawn shop pays for a duplicate. You only need{" "}
          {shortRoute} of the {cards} if you skip the right sets, and the
          pages work out which those are.
        </p>

        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
          <Figure value={threePlus} label="backed by 3+ guides" />
          <Figure value={two} label="backed by 2 guides" />
          <Figure value={one} label="a single guide, and labelled so" />
        </dl>

        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link
            href="/cartas"
            className="row-tap inline-flex items-center rounded-card bg-accent px-4 font-medium text-bg transition-colors hover:bg-accent-strong"
          >
            Browse all {cards} cards
          </Link>
          <Link
            href="/cartas/codigos-de-cajas-fuertes"
            className="row-tap inline-flex items-center text-accent hover:underline"
          >
            Safe codes →
          </Link>
          <Link
            href="/cartas/que-se-pueden-perder"
            className="row-tap inline-flex items-center text-accent hover:underline"
          >
            What you can miss →
          </Link>
        </p>
      </div>
    </section>
  );
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="block figure text-2xl font-bold text-ink">
          {value}
        </span>
        <span className="mt-0.5 block text-xs text-muted">{label}</span>
      </dd>
    </div>
  );
}

export function DatabaseGrid({ entries }: { entries: DatabaseEntry[] }) {
  return (
    <section className="mt-10">
      <h2 className="text-section">
        Explore the database
      </h2>

      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map((entry) => (
          <li key={entry.href}>
            <Link
              href={entry.href}
              className="flex h-full flex-col rounded-card border border-line bg-surface p-4 transition-colors hover:border-line-strong"
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <Icon
                    name={entry.icon}
                    className="size-5 shrink-0 text-accent-2"
                  />
                  {entry.title}
                </span>
                {entry.count !== null ? (
                  <span className="shrink-0 text-sm text-muted tabular-nums">
                    {entry.count}
                    {entry.unit ? ` ${entry.unit}` : ""}
                  </span>
                ) : null}
              </span>
              <span className="mt-1 text-sm text-muted">{entry.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>

      {/*
        The sections the brief asks for that we cannot honestly publish yet.
        Saying so is better than either omitting them silently or shipping
        empty pages. See docs/ui-ux/current-state-audit.md §5.
      */}
      <p className="mt-4 text-xs text-muted">
        Vehicles, animals and weapons have confirmed totals but no verified
        per-item lists anywhere public yet, so there is nothing to browse —
        only counts, which live under the 100% requirements. They become
        database sections here the week real records exist.
      </p>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Recently updated database                                                  */
/* -------------------------------------------------------------------------- */

export type DatasetRow = {
  href: string;
  name: string;
  /** What the dataset holds, e.g. "480 card locations". */
  size: string;
  /** When it was last generated or verified, already formatted. */
  freshness: string;
  /** How well stood up it is — the figure, not an adjective. */
  evidence: string;
};

/**
 * What is in the database and how fresh each part of it is.
 *
 * The audit asked for a "recently updated database" section rather than only
 * a changelog, and the first version of this listed newly added and newly
 * evidence-checked records. It rendered nothing, correctly: every tracked
 * item was added at content version 4 or 6 and none has ever carried a
 * `verifiedIn`, so there are no recent item-level changes to list and there
 * have not been for forty versions.
 *
 * What has actually grown is the datasets — 4,102 map landmarks, then 480
 * card locations — and those changes are invisible at item level because
 * neither is a tracked item. So this says what each dataset holds, when it
 * was last built, and how well attested it is. Every date comes from a build
 * script or the manifest rather than from anybody remembering to update it,
 * and the evidence column is a count, because "well sourced" is an opinion
 * and "181 of 480 backed by three or more guides" is not.
 */
export function DatabaseFreshness({ rows }: { rows: readonly DatasetRow[] }) {
  if (rows.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="text-section">
        What is in the database, and how fresh
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Each dataset, when it was last rebuilt, and how well stood up it is.
        The dates are written by the scripts that generate the data, so they
        cannot drift from it.
      </p>

      <ul className="mt-5 space-y-3">
        {rows.map((row) => (
          <li key={row.href}>
            <Link
              href={row.href}
              className="block rounded-card border border-line bg-surface p-4 transition-colors hover:border-line-strong"
            >
              <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="font-medium text-ink">{row.name}</span>
                <span className="text-sm text-muted tabular-nums">
                  {row.size}
                </span>
              </span>
              <span className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted">
                <span>Last rebuilt {row.freshness}</span>
                <span>{row.evidence}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-xs text-muted">
        <Link href="/changelog" className="underline hover:text-ink">
          The full history of changes
        </Link>{" "}
        · nothing here is published without the sources it rests on.
      </p>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Map preview                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Two counts, never added together.
 *
 * This section used to read "No locations placed yet" while /map reported
 * 4,102, and the design audit called that the most important consistency
 * problem on the site. Both statements were true and they were about
 * different things: the landmarks are gtadb's published coordinates, the pins
 * are collectible positions from our own content, of which there are none.
 *
 * The fix is not to show the bigger number. Replacing one with the other
 * would quietly tell a completionist that four thousand pickups are mapped.
 * So both are shown, each labelled with what it counts, and `landmarkCount`
 * comes from lib/landmark-summary.json — generated by the same script that
 * writes the dataset /map fetches, so the two figures cannot drift again.
 */
/**
 * The handful of categories worth offering as a one-tap entry.
 *
 * Chosen for what a player goes looking for rather than for size: bus stops
 * are the largest category in the dataset at 34 and nobody opens a map to
 * find one. Each `key` is a real category in public/data/landmarks.json and
 * the count is passed in from that file, so a chip cannot promise a filter
 * that turns up empty.
 */
export type MapFilter = { key: string; label: string; count: number };

export function MapPreview({
  landmarkCount,
  markerCount,
  filters,
}: {
  landmarkCount: number;
  markerCount: number;
  filters: readonly MapFilter[];
}) {
  return (
    <section className="mt-10">
      <h2 className="text-section">
        The map of Leonida
      </h2>

      <Link
        href="/map"
        className="mt-5 flex flex-col gap-4 rounded-card border border-line bg-surface p-5 transition-colors hover:border-line-strong sm:flex-row sm:items-center sm:justify-between"
      >
        {/* The island itself, from the same stitched zoom-0 tiles the mission
            locator maps use. The brief asks for a live map preview here; this
            is the honest version of that — the real shape of Leonida, not a
            stock picture of a map. */}
        <Image
          src="/map-overview.jpg"
          alt=""
          width={768}
          height={1024}
          sizes="96px"
          /* 3:4, the island's own proportions, so nothing is cropped away. */
          className="h-28 w-[5.25rem] shrink-0 rounded border border-line object-cover"
        />

        <span className="flex flex-wrap gap-x-8 gap-y-3">
          <span className="block">
            <span className="block figure text-2xl font-bold text-ink">
              {landmarkCount.toLocaleString("en-GB")}
            </span>
            <span className="mt-0.5 block text-sm text-muted">
              places you can find on the map
            </span>
          </span>

          <span className="block">
            <span className="block figure text-2xl font-bold text-ink">
              {markerCount.toLocaleString("en-GB")}
            </span>
            <span className="mt-0.5 block text-sm text-muted">
              collectible pickups pinned
            </span>
          </span>

          <span className="block w-full max-w-xl text-sm text-muted">
            {markerCount > 0
              ? "Shops, safehouses and transport are mapped. Pickup positions are only pinned where we could derive a coordinate."
              : "Shops, gun stores, safehouses, barbers and marinas are all mapped. Nobody has published positions for the flamingos or the cards, and a pin in the wrong place is worse than none, so those stay off."}
          </span>
        </span>

        <span className="shrink-0 text-sm font-medium text-accent">
          Open the map →
        </span>
      </Link>

      {/*
        Filters as links, not as a description of a filter panel.

        The preview used to be one link to a map that opens on its default
        view, leaving someone who wants a gun shop to arrive and go hunting
        through a panel of 41 categories. Each of these opens the map on that
        one kind of place via `?show=`, which also means the result is a URL
        worth bookmarking.
      */}
      {filters.length > 0 ? (
        <>
          <h3 className="mt-5 text-sm font-semibold text-ink">
            Open the map on one kind of place
          </h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {filters.map((filter) => (
              <li key={filter.key}>
                <Link
                  href={`/map?show=${filter.key}`}
                  className="row-tap inline-flex items-center gap-1.5 rounded-card border border-line px-3 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
                >
                  {filter.label}
                  <span className="tabular-nums text-xs opacity-70">
                    {filter.count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
