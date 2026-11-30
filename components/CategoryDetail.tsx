import Link from "next/link";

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

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-section font-bold tracking-tight">
        {heading ?? "What the total is made of"}
      </h2>
      <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-surface">
        {group.breakdown.map((part) => (
          <li
            key={part.name}
            className="flex items-baseline justify-between gap-3 px-3 py-2"
          >
            {/* The note used to sit inline after the name in small grey
                text. That was fine for "approximate" and wrong once a note
                became a sentence explaining why two guides disagree, which
                is the useful kind. It gets its own line. */}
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
        ))}
      </ul>
    </section>
  );
}

export function CategoryTracking({ group }: { group: TrackedGroup }) {
  if (!group.trackedVia) return null;

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-base font-semibold">How to track this</h2>
      <p className="mt-2 text-muted">
        Individual entries are not published yet — nobody has a verified full
        list, and we will not invent one. In the meantime this is counted
        through its 100% requirement, where you can record how many you have.
      </p>
      <Link
        href="/gta-6-100-percent-completion"
        className="mt-1.5 inline-block font-medium hover:text-accent"
      >
        Track it on the 100% requirements page →
      </Link>
    </section>
  );
}
