import Link from "next/link";

import { PATHS } from "@/lib/paths";
import { isCrossChecked } from "@/lib/types";
import type { TrackedGroup } from "@/lib/types";

/**
 * The parts of a category page that have to cope with sparse data.
 *
 * Every section here renders only when it has something real to say, so a
 * category with nothing but a name degrades to a short honest page rather
 * than a scaffold full of empty headings.
 */

export function CategoryEvidence({ group }: { group: TrackedGroup }) {
  if (!group.evidence) return null;

  const { agreement, conflicts } = group.evidence;

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-base font-semibold">How we checked these numbers</h2>
      {/* Says what we did, not what we have not done. The previous wording
          ended "Not confirmed in game by us", which is a disclaimer no
          competitor makes and which buries the real signal: that several
          guides were compared and they agree. */}
      <p className="mt-2 text-muted">
        {isCrossChecked(group.evidence)
          ? `Compared across ${agreement} guides, which agree on this figure. Where any of them disagreed, it is noted on the page rather than smoothed over.`
          : `Currently from ${agreement} source${agreement === 1 ? "" : "s"}. We publish it as a single-source figure until another guide corroborates it.`}
      </p>
      {conflicts.length > 0 ? (
        <ul className="mt-2 space-y-1 rounded border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-warn">
          {conflicts.map((conflict) => (
            <li key={conflict}>{conflict}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

type BreakdownPart = TrackedGroup["breakdown"][number];

/**
 * What a category's total is made of.
 *
 * Three kinds of row, where a breakdown mixes them. The vehicles list held
 * five classes, a restatement of the 277 that count and a separate 280 that
 * do not, rendered as one flat column of seven numbers — a reader adding
 * them up got 834. Classes now sit together under a line that totals them,
 * and the excluded sets are their own block saying what they are excluded
 * from.
 *
 * A breakdown whose rows carry no role, such as the eighteen card sets, is
 * still one plain list: there is nothing to separate.
 */
export function CategoryBreakdown({
  group,
  heading,
}: {
  group: TrackedGroup;
  /** "What the total is made of" is right for a vehicle count and wrong for
   *  a list of 18 named card sets, which is the page's main content. */
  heading?: string;
}) {
  if (group.breakdown.length === 0) return null;

  const classes = group.breakdown.filter((part) => part.role === "class");
  const excluded = group.breakdown.filter((part) => part.role === "excluded");
  // A row restating the category total is dropped: the heading already
  // carries it, and repeating it in the list is what made the column
  // unaddable in the first place.
  const plain = group.breakdown.filter((part) => part.role === null);

  const classTotal = classes.reduce((acc, part) => acc + (part.total ?? 0), 0);
  const reconciles = classes.length > 0 && classTotal === group.total;

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-section">
        {heading ?? "What the total is made of"}
      </h2>

      {classes.length > 0 ? (
        <>
          <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-surface">
            {classes.map((part) => (
              <BreakdownRow key={part.name} part={part} />
            ))}

            {/* The sum, shown rather than left for the reader to do. It is
                also enforced: lib/content-core.ts fails the build if these
                stop adding up to the category total. */}
            {reconciles ? (
              <li className="flex items-baseline justify-between gap-3 bg-surface-2 px-3 py-2 font-medium text-ink">
                <span>Adds up to</span>
                <span className="shrink-0 tabular-nums">{classTotal}</span>
              </li>
            ) : null}
          </ul>

          {excluded.length > 0 ? (
            <>
              <h3 className="mt-6 text-sm font-semibold text-ink">
                Counted separately, and not part of that total
              </h3>
              <p className="mt-1 text-xs text-muted">
                Reported as not counting toward the {group.name.toLowerCase()}{" "}
                requirement. Listed because they exist and people look for
                them, not because they add to the {group.total}.
              </p>
              <ul className="mt-2 divide-y divide-line rounded-card border border-line bg-surface">
                {excluded.map((part) => (
                  <BreakdownRow key={part.name} part={part} />
                ))}
              </ul>
            </>
          ) : null}
        </>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-surface">
          {plain.map((part) => (
            <BreakdownRow key={part.name} part={part} />
          ))}
        </ul>
      )}
    </section>
  );
}

function BreakdownRow({ part }: { part: BreakdownPart }) {
  return (
    <li className="flex items-baseline justify-between gap-3 px-3 py-2">
      {/* The note used to sit inline after the name in small grey text. That
          was fine for "approximate" and wrong once a note became a sentence
          explaining why two guides disagree, which is the useful kind. It
          gets its own line. */}
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span>{part.name}</span>
          {part.type ? (
            <span className="rounded border border-line px-1.5 text-[11px] text-muted">
              {part.type}
            </span>
          ) : null}
        </span>
        {part.note ? (
          <span className="mt-0.5 block text-xs text-muted/80">
            {part.note}
          </span>
        ) : null}
      </span>
      <span className="shrink-0 tabular-nums text-muted">
        {part.total ?? "not counted"}
      </span>
    </li>
  );
}

export function CategoryTracking({
  group,
  records,
}: {
  group: TrackedGroup;
  /**
   * Where this category's individual records live, once they exist. Vehicles
   * have them; animals and weapons do not yet, and the paragraph below is
   * written for each case rather than claiming the same thing for both.
   */
  records?: { href: string; label: string } | null;
}) {
  if (!group.trackedVia) return null;

  const lower = group.name.toLowerCase();

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-base font-semibold">How to track this</h2>
      {records ? (
        <p className="mt-2 text-muted">
          Every one of these is now listed by name, with the guides reporting
          it. This page is the count the 100% requirement asks for; the list
          is where you look one up.
        </p>
      ) : (
        <p className="mt-2 text-muted">
          Individual entries are not published yet — nobody has a verified full
          list, and we will not invent one. In the meantime this is counted
          through its 100% requirement, where you can record how many you have.
        </p>
      )}

      {records ? (
        <Link
          href={records.href}
          className="mt-1.5 inline-block font-medium text-accent hover:underline"
        >
          {records.label} →
        </Link>
      ) : null}
      <p className="mt-2">
        <Link
          href="/gta-6-100-por-ciento"
          className="font-medium hover:text-accent"
        >
          Track it on the 100% requirements page →
        </Link>
      </p>

      {/*
        Where the site does hold individual records, said here.

        A reader who came looking for one named thing and found a count is
        owed somewhere to go.
      */}
      <h3 className="mt-6 text-base font-semibold">
        What is listed one by one
      </h3>
      <p className="mt-2 text-muted">
        {records
          ? `Elsewhere on the site, these also name every entry:`
          : `The ${lower} count is a total, not a list. These are the parts of the site that do name every entry:`}
      </p>
      <ul className="mt-2 space-y-1">
        <li>
          <Link href="/vehiculos" className="font-medium hover:text-accent">
            558 vehicles
          </Link>
          <span className="text-muted">
            {" "}
            — 277 base models and 281 standout one-offs, by name
          </span>
        </li>
        <li>
          <Link href={PATHS.map} className="font-medium hover:text-accent">
            4,102 places on the map
          </Link>
          <span className="text-muted">
            {" "}
            — named, with their district and what kind of place each is
          </span>
        </li>
        <li>
          <Link href="/cartas" className="font-medium hover:text-accent">
            480 collectible cards
          </Link>
          <span className="text-muted">
            {" "}
            — each with directions and how many guides agree on them
          </span>
        </li>
        <li>
          <Link href={PATHS.missions} className="font-medium hover:text-accent">
            101 story missions
          </Link>
          <span className="text-muted"> — by chapter, with walkthroughs</span>
        </li>
      </ul>
    </section>
  );
}
