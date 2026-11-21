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
      <h2 className="text-base font-semibold">Where these numbers come from</h2>
      <p className="mt-2 text-muted">
        {isCrossChecked(group.evidence)
          ? `Cross-checked against ${agreement} publications that agree; independent origin not established. Not confirmed in game by us.`
          : `Reported by ${agreement} source${agreement === 1 ? "" : "s"}. Not corroborated, and not confirmed in game by us.`}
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

export function CategoryBreakdown({ group }: { group: TrackedGroup }) {
  if (group.breakdown.length === 0) return null;

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-base font-semibold">What the total is made of</h2>
      <ul className="mt-2 divide-y divide-line rounded-lg border border-line bg-surface">
        {group.breakdown.map((part) => (
          <li
            key={part.name}
            className="flex items-baseline justify-between gap-3 px-3 py-2"
          >
            <span>
              {part.name}
              {part.note ? (
                <span className="ml-2 text-xs text-muted/80">{part.note}</span>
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
