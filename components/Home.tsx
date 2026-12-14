import Image from "next/image";
import Link from "next/link";

import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/Icon";
import { formatCount } from "@/lib/locale";
import { PATHS } from "@/lib/paths";
import { fill, ui } from "@/lib/ui";

const COPY = ui.home;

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
export type HeroStat = { value: number; label: string; href: string };

export function Hero({
  stats = [],
  children,
}: {
  /** A strip of headline counts under the actions. Passed in, never typed. */
  stats?: readonly HeroStat[];
  children?: React.ReactNode;
}) {
  const h1 = COPY.h1.replace("GTA 6", "GTA\u00a06");
  // "100%" is the phrase the whole site is built around, so it is the one
  // piece of the headline set in neon. The words stay one h1 either way.
  const [before, after] = h1.includes("100%")
    ? [h1.slice(0, h1.indexOf("100%")), h1.slice(h1.indexOf("100%") + 4)]
    : [h1, null];

  return (
    <section
      className="relative isolate -mx-4 overflow-hidden border-b border-line px-4"
      style={{ backgroundImage: "var(--gradient-night)" }}
    >
      {/* A neon floor grid fading up into the night. Pure CSS, no image
          request, and nothing sits on it but the bottom of the section. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-48 opacity-40 [mask-image:linear-gradient(to_top,black,transparent)]"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in oklab, var(--accent) 45%, transparent) 1px, transparent 1px), linear-gradient(to top, color-mix(in oklab, var(--accent-2) 40%, transparent) 1px, transparent 1px)",
          backgroundSize: "56px 28px",
          transform: "perspective(420px) rotateX(58deg)",
          transformOrigin: "bottom",
        }}
      />
      <Palms />

      <div className="mx-auto w-full max-w-content py-12 md:py-20">
        <div className="gap-12 lg:grid lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)] lg:items-center">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-semibold tracking-[0.18em] text-accent uppercase">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-accent shadow-[0_0_10px_var(--accent)]"
              />
              {COPY.eyebrow}
            </p>

            {/*
              The h1 keeps the phrase people actually search for; the slogan
              is the tagline under it. Capitals are CSS only (.text-hero), so
              the words in the markup are unchanged.
            */}
            <h1 className="mt-5 max-w-3xl text-hero text-balance">
              {before}
              {after !== null ? (
                <>
                  <span className="text-neon">100%</span>
                  {after}
                </>
              ) : null}
            </h1>

            <p className="mt-4 font-display text-xl font-medium tracking-wide text-accent-2 uppercase md:text-2xl">
              {COPY.tagline}
            </p>

            <p className="mt-3 max-w-2xl text-base text-muted md:text-lg">
              {COPY.blurb.replace("GTA 6", "GTA\u00a06")}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <HeroAction href={PATHS.completion} tone="primary">
                {COPY.actionTracker}
              </HeroAction>
              <HeroAction href={PATHS.map}>{COPY.actionMap}</HeroAction>
              <HeroAction href={PATHS.catalogue}>
                {COPY.actionDatabase}
              </HeroAction>
            </div>

            {stats.length > 0 ? (
              <ul className="mt-8 grid max-w-xl grid-cols-3 gap-2">
                {stats.map((stat) => (
                  <li key={stat.href}>
                    <Link
                      href={stat.href}
                      className="neon-card block rounded-card px-3 py-2.5"
                    >
                      <span className="block font-display text-2xl font-bold text-ink figure md:text-3xl">
                        {formatCount(stat.value)}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {stat.label}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}

            {/* Desktop only: a phone has no Ctrl key. The search button in
                the header is the mobile path. */}
            <p className="mt-5 hidden text-xs text-muted md:block">
              {COPY.searchHintLead}{" "}
              <kbd className="rounded border border-line-strong px-1.5 py-0.5 font-mono">
                Ctrl
              </kbd>{" "}
              <kbd className="rounded border border-line-strong px-1.5 py-0.5 font-mono">
                K
              </kbd>{" "}
              {COPY.searchHintTail}
            </p>
          </div>

          {/*
            The photograph sits beside the text, never under it, so it can be
            shown at full strength. A sunset frame and glow give it the neon
            treatment without laying anything over the picture itself.
          */}
          <figure className="relative mt-12 lg:mt-0">
            <div
              aria-hidden="true"
              className="absolute -inset-3 -z-10 rounded-[1.25rem] opacity-60 blur-2xl"
              style={{ backgroundImage: "var(--gradient-sunset)" }}
            />
            <div
              className="rounded-[1.1rem] p-[2px] shadow-2xl"
              style={{ backgroundImage: "var(--gradient-sunset)" }}
            >
              <Image
                src="/landmarks/hero-vice-city.jpg"
                alt={COPY.heroAlt}
                width={1600}
                height={900}
                priority
                fetchPriority="high"
                sizes="(max-width: 1024px) 100vw, 36rem"
                className="w-full rounded-[1rem] object-cover"
              />
            </div>

            {/* CC BY asks for credit, and it belongs with the picture. */}
            <figcaption className="mt-3 text-[11px] text-muted">
              {COPY.heroCreditLead}{" "}
              <a
                href="https://map.gtadb.org"
                rel="nofollow noopener"
                target="_blank"
                className="underline hover:text-ink"
              >
                gtadb.org
              </a>{" "}
              {COPY.heroCreditMiddle}{" "}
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

      {/* The sunset line along the bottom. Carries no text. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[3px]"
        style={{ backgroundImage: "var(--gradient-sunset)" }}
      />
    </section>
  );
}

/**
 * Two palm silhouettes at the hero's edges, drawn here as plain SVG paths.
 * Our own shapes, not traced from any artwork. Decorative and hidden from
 * assistive tech; on phones they are dropped so they never crowd the text.
 */
function Palms() {
  const palm = (
    <g fill="currentColor">
      <path d="M58 300 C62 240 66 180 78 120 L84 121 C74 182 70 242 68 300 Z" />
      <path d="M80 118 C60 96 30 92 4 104 C30 82 62 84 82 112 Z" />
      <path d="M80 118 C64 80 70 50 90 26 C82 54 82 84 86 114 Z" />
      <path d="M82 116 C104 84 136 76 166 86 C138 90 112 100 86 120 Z" />
      <path d="M82 118 C110 108 140 116 160 140 C134 124 108 122 84 122 Z" />
      <path d="M80 120 C56 116 32 128 18 152 C36 126 58 118 80 116 Z" />
    </g>
  );
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden md:block">
      <svg
        viewBox="0 0 170 300"
        className="absolute -bottom-2 -left-6 h-72 text-[#06030c] opacity-80 [[data-theme=light]_&]:text-accent/15"
      >
        {palm}
      </svg>
      <svg
        viewBox="0 0 170 300"
        className="absolute right-[-1.5rem] -bottom-2 h-56 -scale-x-100 text-[#06030c] opacity-70 [[data-theme=light]_&]:text-accent/15"
      >
        {palm}
      </svg>
    </div>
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
  // The primary action is the sunset fill with dark text (6.10 at its
  // pinkest), never white: white on this pink is 3.29 and fails. See
  // docs/ui-ux/design-system.md.
  const classes =
    tone === "primary"
      ? "btn-neon font-semibold"
      : "border border-line-strong bg-surface/50 font-medium text-ink backdrop-blur hover:border-accent hover:text-accent";

  return (
    <Link
      href={href}
      className={`row-tap flex items-center rounded-full px-5 text-sm transition-colors ${classes}`}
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
      <h2 className="text-section">{COPY.systemsHeading}</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        {COPY.systemsBlurb}
      </p>

      <ul className="mt-5 grid gap-3 sm:grid-cols-3">
        {cards.map((card) => (
          <li key={card.href}>
            <Link
              href={card.href}
              className="flex h-full flex-col neon-card rounded-card p-4"
            >
              <span className="figure font-display text-4xl font-bold text-neon">
                {formatCount(card.count)}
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
        className="rounded-card border border-accent/40 p-5 shadow-[0_20px_60px_-30px_var(--glow)] sm:p-8"
        style={{ backgroundImage: "var(--gradient-night)" }}
      >
        <p className="font-display text-xs font-medium tracking-[0.18em] text-accent-2 uppercase">
          {COPY.cardsEyebrow}
        </p>

        <h2 className="mt-2 text-section">
          {fill(COPY.cardsHeading, { cards: formatCount(cards) })}
        </h2>

        <p className="mt-2 max-w-2xl text-sm text-muted">
          {fill(COPY.cardsBlurb, {
            sets: formatCount(sets),
            shortRoute: formatCount(shortRoute),
            cards: formatCount(cards),
          })}
        </p>

        {/*
          Worded apart from the agreement badges on purpose. These say
          "respaldadas por 3 guías o más"; agreementLabel says "3+ guías
          coinciden". Same fact, and neither is allowed to drift into
          "verificado" or "confirmado" -- see lib/agreement.ts.
        */}
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
          <Figure value={threePlus} label={COPY.cardsThreePlus} />
          <Figure value={two} label={COPY.cardsTwo} />
          <Figure value={one} label={COPY.cardsOne} />
        </dl>

        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link
            href={PATHS.cards}
            className="btn-neon row-tap inline-flex items-center rounded-full px-5 font-semibold"
          >
            {fill(COPY.cardsBrowse, { cards: formatCount(cards) })}
          </Link>
          <Link
            href={PATHS.cardsSafeCodes}
            className="row-tap inline-flex items-center text-accent hover:underline"
          >
            {COPY.cardsSafeCodes}
          </Link>
          <Link
            href={PATHS.cardsMissable}
            className="row-tap inline-flex items-center text-accent hover:underline"
          >
            {COPY.cardsMissable}
          </Link>
          {/*
            Added after the link audit of the built pages: /cartas/mas-valiosas
            had exactly one inbound link in all 774 of them — the /cartas hub —
            despite being one of the few pages here that answers a query people
            actually type. Two of its three siblings were already on the home
            page; it was the one left off.
          */}
          <Link
            href={PATHS.cardsMostValuable}
            className="row-tap inline-flex items-center text-accent hover:underline"
          >
            {COPY.cardsMostValuable}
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
        <span className="block figure font-display text-3xl font-bold text-ink">
          {formatCount(value)}
        </span>
        <span className="mt-0.5 block text-xs text-muted">{label}</span>
      </dd>
    </div>
  );
}

export function DatabaseGrid({ entries }: { entries: DatabaseEntry[] }) {
  return (
    <section className="mt-10">
      <h2 className="text-section">{COPY.gridHeading}</h2>

      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map((entry) => (
          <li key={entry.href}>
            <Link
              href={entry.href}
              className="flex h-full flex-col neon-card rounded-card p-4"
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <Icon
                    name={entry.icon}
                    className="size-6 shrink-0 rounded-md bg-accent-2/10 p-0.5 text-accent-2"
                  />
                  {entry.title}
                </span>
                {entry.count !== null ? (
                  <span className="shrink-0 text-sm text-muted tabular-nums">
                    {formatCount(entry.count)}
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
      <p className="mt-4 text-xs text-muted">{COPY.gridNothingYet}</p>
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
      <h2 className="text-section">{COPY.freshnessHeading}</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        {COPY.freshnessBlurb}
      </p>

      <ul className="mt-5 space-y-3">
        {rows.map((row) => (
          <li key={row.href}>
            <Link
              href={row.href}
              className="block neon-card rounded-card p-4"
            >
              <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="font-medium text-ink">{row.name}</span>
                <span className="text-sm text-muted tabular-nums">
                  {row.size}
                </span>
              </span>
              <span className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted">
                <span>
                  {fill(COPY.freshnessRebuilt, { date: row.freshness })}
                </span>
                <span>{row.evidence}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-xs text-muted">
        <Link
          href={PATHS.changelog}
          className="underline hover:text-ink"
        >
          {COPY.freshnessHistory}
        </Link>{" "}
        {COPY.freshnessTail}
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
 * This section used to read "No locations placed yet" while the map page
 * 4,102, and the design audit called that the most important consistency
 * problem on the site. Both statements were true and they were about
 * different things: the landmarks are gtadb's published coordinates, the pins
 * are collectible positions from our own content, of which there are none.
 *
 * The fix is not to show the bigger number. Replacing one with the other
 * would quietly tell a completionist that four thousand pickups are mapped.
 * So both are shown, each labelled with what it counts, and `landmarkCount`
 * comes from lib/landmark-summary.json — generated by the same script that
 * writes the dataset the map fetches, so the two figures cannot drift.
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
      <h2 className="text-section">{COPY.mapHeading}</h2>

      <Link
        href={PATHS.map}
        className="mt-5 flex flex-col gap-4 neon-card rounded-card p-5 sm:flex-row sm:items-center sm:justify-between"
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
            <span className="block figure font-display text-3xl font-bold text-ink">
              {formatCount(landmarkCount)}
            </span>
            <span className="mt-0.5 block text-sm text-muted">
              {COPY.mapPlaces}
            </span>
          </span>

          <span className="block">
            <span className="block figure font-display text-3xl font-bold text-ink">
              {formatCount(markerCount)}
            </span>
            <span className="mt-0.5 block text-sm text-muted">
              {COPY.mapPins}
            </span>
          </span>

          <span className="block w-full max-w-xl text-sm text-muted">
            {markerCount > 0 ? COPY.mapSomePinned : COPY.mapNonePinned}
          </span>
        </span>

        <span className="shrink-0 text-sm font-medium text-accent">
          {COPY.mapOpen}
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
            {COPY.mapFiltersHeading}
          </h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {filters.map((filter) => (
              <li key={filter.key}>
                <Link
                  href={`${PATHS.map}?show=${filter.key}`}
                  className="row-tap inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/60 px-3.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
                >
                  {filter.label}
                  <span className="tabular-nums text-xs opacity-70">
                    {formatCount(filter.count)}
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
