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
 * There is no artwork here, and that is deliberate rather than unfinished.
 *
 * The brief asks for "large cinematic Leonida artwork". We have none we are
 * entitled to use: Rockstar's art is theirs, and original artwork has to be
 * commissioned and approved. So the hero is typographic, with one restrained
 * radial wash — the brief also says to avoid excessive gradients and glow.
 * It is built to accept an image behind the text later without the layout
 * changing: add a background to the outer section and the overlay already
 * keeps the text readable.
 */
export function Hero({ children }: { children?: React.ReactNode }) {
  return (
    <section className="relative isolate -mx-4 overflow-hidden border-b border-line px-4">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-70"
        style={{
          backgroundImage:
            "radial-gradient(70% 55% at 18% 0%, var(--surface-2) 0%, transparent 60%), radial-gradient(55% 45% at 100% 10%, color-mix(in oklab, var(--accent) 14%, transparent) 0%, transparent 70%)",
        }}
      />

      <div className="mx-auto w-full max-w-content py-12 md:py-20">
        <p className="font-display text-sm font-medium tracking-[0.2em] text-accent-2 uppercase">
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
        <h1 className="mt-3 max-w-3xl text-hero leading-[1.05] font-bold tracking-tight text-balance">
          The complete GTA 6 100% completion tracker and world database
        </h1>

        <p className="mt-4 font-display text-xl text-ink md:text-2xl">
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
          <HeroAction href="/gta-6-100-percent-completion">
            Start the 100% tracker
          </HeroAction>
          <HeroAction href="/catalogue">Browse the database</HeroAction>
        </div>

        <p className="mt-4 text-xs text-muted">
          Or press{" "}
          <kbd className="rounded border border-line-strong px-1.5 py-0.5">
            Ctrl
          </kbd>{" "}
          <kbd className="rounded border border-line-strong px-1.5 py-0.5">
            K
          </kbd>{" "}
          to search everything.
        </p>

        {children}
      </div>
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
      <h2 className="text-section font-bold tracking-tight">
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
              <span className="font-display text-3xl font-bold tabular-nums">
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

export function DatabaseGrid({ entries }: { entries: DatabaseEntry[] }) {
  return (
    <section className="mt-10">
      <h2 className="text-section font-bold tracking-tight">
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
export function MapPreview({
  landmarkCount,
  markerCount,
}: {
  landmarkCount: number;
  markerCount: number;
}) {
  return (
    <section className="mt-10">
      <h2 className="text-section font-bold tracking-tight">
        The map of Leonida
      </h2>

      <Link
        href="/map"
        className="mt-5 flex flex-col gap-4 rounded-card border border-line bg-surface p-5 transition-colors hover:border-line-strong sm:flex-row sm:items-center sm:justify-between"
      >
        <span className="flex flex-wrap gap-x-8 gap-y-3">
          <span className="block">
            <span className="block font-display text-2xl font-bold tabular-nums text-ink">
              {landmarkCount.toLocaleString("en-GB")}
            </span>
            <span className="mt-0.5 block text-sm text-muted">
              places you can find on the map
            </span>
          </span>

          <span className="block">
            <span className="block font-display text-2xl font-bold tabular-nums text-ink">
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
    </section>
  );
}
