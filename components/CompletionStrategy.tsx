import Link from "next/link";

import type {
  CompletionStrategy,
  StoryDeadlines,
  StrategyEntry,
  StrategyList,
} from "@/lib/completion-strategy";

/**
 * Which of the 35 to plan around, and where the deadlines are.
 *
 * The checklist below this shows "39 of 39" and "100 of 125" in the same
 * typeface. Both are true and only one of them is a warning: the first has no
 * room for error and the second has twenty-five spare. This section is the
 * page saying which is which.
 *
 * It is placed above the tracker on purpose. A player arriving mid-playthrough
 * wants the checklist, but a player arriving before they start wants to know
 * what has a deadline on it — and that reader cannot act on the information
 * after they have already missed it. The lists are short and the long tails
 * sit inside disclosures, so the tracker is still a screen away rather than
 * five.
 *
 * No difficulty ranking. The data has quantities, not difficulty, and 42
 * drone time trials at gold would sort as "easier" than 100 flamingos.
 */
export function CompletionStrategyPanel({
  strategy,
  deadlines,
  total,
}: {
  strategy: CompletionStrategy;
  deadlines: StoryDeadlines;
  /** How many requirements there are, for the summary line. */
  total: number;
}) {
  const atRisk = deadlines.permanent + deadlines.disputed;

  return (
    <section className="mt-8">
      <h2 className="text-section font-bold tracking-tight">
        Plan which to do first
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Most of the {total} requirements ask for part of a category, so there
        is spare almost everywhere. A few ask for all of it, and those are the
        ones worth knowing about before you start rather than after.
      </p>

      {/*
        The deadline warning leads, because it is the only part of this a
        reader cannot act on later. Everything else can be caught up.
      */}
      {atRisk > 0 ? (
        <div className="mt-4 rounded-card border border-accent/40 bg-surface-2 p-4 text-sm">
          <h3 className="font-semibold text-ink">
            The story is the part with a deadline
          </h3>
          <p className="mt-1 text-muted">
            Missions cannot be replayed, and{" "}
            <strong className="font-semibold text-ink">
              {deadlines.permanent} of the {deadlines.requiredTotal} missions
              the story requirement needs
            </strong>{" "}
            are reported to be gone for good in that save if you skip them
            {deadlines.disputed > 0 ? (
              <>
                , with {deadlines.disputed} more where guides disagree about
                whether you can get them back
              </>
            ) : null}
            . Nothing else on this page can be lost that way: every other
            requirement counts things you can still go and do after the
            credits.
          </p>
          <p className="mt-2">
            <Link
              href="/missables"
              className="font-medium text-accent hover:underline"
            >
              See which missions, and when each one closes →
            </Link>
          </p>
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <StrategyCard
          heading="No room for error"
          list={strategy.noMargin}
          blurb="Every one that exists is needed. Miss one and there is nothing else to count in its place."
          render={(entry) => `all ${entry.required}`}
          tone="warn"
        />

        <StrategyCard
          heading="Where the slack is"
          list={strategy.mostSlack}
          blurb="You can skip some of these and still finish the requirement. The number is how many you never have to touch."
          render={(entry) =>
            `${entry.required} of ${entry.totalAvailable} — ${entry.spare} spare`
          }
          tone="plain"
        />

        {/*
          The only card whose badge counts what is shown rather than a
          population. "No room for error — 10" means ten requirements have no
          margin; "Fewest to do — 30" would mean nothing, because 30 is every
          requirement that counts a number of things, which is the whole list
          rather than a finding.
        */}
        <StrategyCard
          heading="Fewest to do"
          list={strategy.fewest}
          countMode="shown"
          blurb="The shortest by count. That is quantity and not difficulty — a handful of gold medals can take longer than a hundred pickups."
          render={(entry) =>
            entry.totalAvailable !== null && entry.totalAvailable > entry.required
              ? `${entry.required} of ${entry.totalAvailable}`
              : `${entry.required}`
          }
          tone="plain"
        />

        <StrategyCard
          heading="Margin unknown"
          list={strategy.unknownTotal}
          blurb="Nobody has published how many of these exist, so we cannot tell you how many you can skip. Treat them as needing all of it until that changes."
          render={(entry) => `${entry.required} needed, total unknown`}
          tone="plain"
        />
      </div>

      {/*
        What the audit asked for and the data cannot support.

        "Requirements best completed together" needs to know that two of them
        are done in the same place or the same activity, and nothing in this
        dataset records that. Guessing it would send somebody on a route we
        invented. The planner is the honest version: it orders by what is
        actually left to do.
      */}
      <div className="mt-4 rounded-card border border-line bg-surface p-4 text-sm">
        <h3 className="font-semibold text-ink">What to do next</h3>
        <p className="mt-1 text-muted">
          We do not group these into &ldquo;do these together&rdquo; routes.
          That needs to know which requirements share a place or an activity,
          and nothing we have records that — a route we invented would cost
          you more than no route. What we can do is order what is left by what
          you have already ticked.
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <Link
            href="/what-next"
            className="font-medium text-accent hover:underline"
          >
            Work out what to do next →
          </Link>
          <Link
            href="/stuck-at-99"
            className="font-medium text-accent hover:underline"
          >
            Stuck at 99%? →
          </Link>
        </p>
      </div>
    </section>
  );
}

function StrategyCard({
  heading,
  list,
  blurb,
  render,
  tone,
  /**
   * What the badge counts. "population" is how many requirements the finding
   * covers; "shown" is for a card that is a top-N rather than a set.
   */
  countMode = "population",
}: {
  heading: string;
  list: StrategyList;
  blurb: string;
  render: (entry: StrategyEntry) => string;
  tone: "warn" | "plain";
  countMode?: "population" | "shown";
}) {
  const { entries, total } = list;
  if (entries.length === 0) return null;

  const population = countMode === "population";

  return (
    <div
      className={`rounded-card border p-4 ${
        tone === "warn" ? "border-accent/40 bg-surface-2" : "border-line bg-surface"
      }`}
    >
      <h3 className="flex items-baseline justify-between gap-2 text-sm font-semibold text-ink">
        {heading}
        <span className="text-xs font-normal text-muted tabular-nums">
          {population ? total : entries.length}
        </span>
      </h3>
      <p className="mt-1 text-xs text-muted">{blurb}</p>

      <ul className="mt-3 space-y-1.5 text-sm">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5"
          >
            <Link
              href={`/requirements/${entry.slug}`}
              className="text-ink hover:text-accent"
            >
              {entry.name}
            </Link>
            <span className="flex items-baseline gap-2">
              <span className="text-xs text-muted tabular-nums">
                {render(entry)}
              </span>
              {/* Where to go and find them, when a category tracks this. */}
              {entry.findHref ? (
                <Link
                  href={entry.findHref}
                  className="text-xs text-accent hover:underline"
                  aria-label={`Where to find ${entry.name}`}
                >
                  find
                </Link>
              ) : null}
            </span>
          </li>
        ))}
      </ul>

      {/* Said rather than cut silently: a list showing eight of nine with the
          heading reading "8" is the quiet truncation the card-set table got
          wrong once already. A top-N card says nothing, because there is no
          remainder to report — every other requirement is simply longer. */}
      {population && total > entries.length ? (
        <p className="mt-2 text-xs text-muted">
          and {total - entries.length} more in the checklist below
        </p>
      ) : null}
    </div>
  );
}
