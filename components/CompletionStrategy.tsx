import Link from "next/link";

import type {
  CompletionStrategy,
  StoryDeadlines,
  StrategyEntry,
  StrategyList,
} from "@/lib/completion-strategy";
import { PATHS, requirementPath } from "@/lib/paths";
import { requirementName } from "@/lib/requirement-copy";
import type { Requirement } from "@/lib/requirements";
import { fill, ui } from "@/lib/ui";

const COPY = ui.strategy;

/**
 * The Spanish name for a strategy entry. `requirementName` only reads the id,
 * falling back to the name, so the entry's own two fields are enough.
 */
function entryName(entry: StrategyEntry): string {
  return requirementName({ id: entry.id, name: entry.name } as Requirement);
}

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
      <h2 className="text-section">{COPY.planFirst}</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        {fill(COPY.intro, { total: String(total) })}
      </p>

      {/*
        The deadline warning leads, because it is the only part of this a
        reader cannot act on later. Everything else can be caught up.
      */}
      {atRisk > 0 ? (
        <div className="mt-4 rounded-card border border-accent/40 bg-surface-2 p-4 text-sm">
          <h3 className="font-semibold text-ink">{COPY.deadlineHeading}</h3>
          <p className="mt-1 text-muted">
            {COPY.deadlineLead}{" "}
            <strong className="font-semibold text-ink">
              {fill(COPY.deadlineStrong, {
                permanent: String(deadlines.permanent),
                total: String(deadlines.requiredTotal),
              })}
            </strong>{" "}
            {COPY.deadlineTail}
            {deadlines.disputed > 0
              ? fill(COPY.deadlineDisputed, {
                  count: String(deadlines.disputed),
                })
              : null}
            {COPY.deadlineEnd}
          </p>
          <p className="mt-2">
            <Link
              href={PATHS.missables}
              className="font-medium text-accent hover:underline"
            >
              {COPY.deadlineLink}
            </Link>
          </p>
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <StrategyCard
          heading={COPY.noMargin}
          list={strategy.noMargin}
          blurb={COPY.noMarginBlurb}
          render={(entry) =>
            fill(COPY.noMarginValue, { required: String(entry.required) })
          }
          tone="warn"
        />

        <StrategyCard
          heading={COPY.slack}
          list={strategy.mostSlack}
          blurb={COPY.slackBlurb}
          render={(entry) =>
            fill(COPY.slackValue, {
              required: String(entry.required),
              total: String(entry.totalAvailable),
              spare: String(entry.spare),
            })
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
          heading={COPY.fewest}
          list={strategy.fewest}
          countMode="shown"
          blurb={COPY.fewestBlurb}
          render={(entry) =>
            entry.totalAvailable !== null && entry.totalAvailable > entry.required
              ? fill(COPY.fewestValue, {
                  required: String(entry.required),
                  total: String(entry.totalAvailable),
                })
              : `${entry.required}`
          }
          tone="plain"
        />

        <StrategyCard
          heading={COPY.unknownTotal}
          list={strategy.unknownTotal}
          blurb={COPY.unknownTotalBlurb}
          render={(entry) =>
            fill(COPY.unknownTotalValue, { required: String(entry.required) })
          }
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
        <h3 className="font-semibold text-ink">{COPY.nextHeading}</h3>
        <p className="mt-1 text-muted">{COPY.nextBody}</p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <Link
            href={PATHS.whatNext}
            className="font-medium text-accent hover:underline"
          >
            {COPY.nextLink}
          </Link>
          {/* The nav's own wording, not a second copy of it: the same
              question asked two ways would drift apart. */}
          <Link
            href={PATHS.stuckAt99}
            className="font-medium text-accent hover:underline"
          >
            {ui.nav.links.stuckAt99} →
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
              href={requirementPath(entry.slug)}
              className="text-ink hover:text-accent"
            >
              {entryName(entry)}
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
                  aria-label={fill(COPY.whereToFind, { name: entryName(entry) })}
                >
                  {COPY.find}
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
          {fill(COPY.andMore, { count: String(total - entries.length) })}
        </p>
      ) : null}
    </div>
  );
}
