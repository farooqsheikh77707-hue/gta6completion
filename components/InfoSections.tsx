import Link from "next/link";

import { VERIFICATION_HELP, VERIFICATION_LABEL } from "@/components/Badge";
import { formatDate } from "@/lib/seo";
import type { ChangelogEntry, TrackedGroup, VerificationStatus } from "@/lib/types";

/**
 * The short reference sections that sit BELOW the tracker. The tool always
 * comes first so a phone user reaches the checkboxes without scrolling.
 */

const STATUS_ORDER: VerificationStatus[] = [
  "confirmed-in-game",
  "officially-confirmed",
  "community-reported",
  "unverified",
];

export function InfoSections({
  changelog,
  relatedCategories = [],
  updatedAt,
}: {
  changelog: readonly ChangelogEntry[];
  relatedCategories?: readonly TrackedGroup[];
  updatedAt: string;
}) {
  return (
    <div className="mt-10 space-y-8 text-sm leading-relaxed">
      <section>
        <h2 className="text-base font-semibold">
          What counts toward 100% completion
        </h2>
        <p className="mt-2 text-muted">
          The percentage is the number of required items you have checked off,
          divided by the total number required. Categories and the overall
          number use the same denominator, so they can never disagree, and
          category percentages are never averaged together.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>
            When a category&rsquo;s full total is confirmed, that total is the
            denominator — even if we have only mapped part of it yet.
          </li>
          <li>
            When it is not confirmed, only the items we can list count, and the
            result is labelled <strong>Provisional</strong>.
          </li>
          <li>
            Items nobody has confirmed as required are tagged{" "}
            <strong>Unclear if it counts</strong> and left out of the
            percentage entirely — never quietly treated as optional.
          </li>
          <li>
            Optional content is counted on its own line and never folded into
            the main percentage.
          </li>
          <li>
            If an item turns out not to exist, it stops counting but stays
            visible to anyone who had already checked it.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-base font-semibold">How spoilers work</h2>
        <p className="mt-2 text-muted">
          Spoiler-free mode is on by default. Mission names that could spoil
          the story are hidden behind a placeholder like &ldquo;Chapter 3 ·
          Mission 4&rdquo; until you reveal one, or until you check it off. The
          switch above the checklist turns it off for the whole site, and your
          choice is remembered in this browser.
        </p>
      </section>

      <section>
        <h2 className="text-base font-semibold">How items are verified</h2>
        <p className="mt-2 text-muted">
          Every item carries where its information came from. Anything below
          confirmed shows a tag on the row, so you always know what you are
          trusting.
        </p>
        <dl className="mt-2 space-y-1.5">
          {STATUS_ORDER.map((status) => (
            <div key={status} className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
              <dt className="shrink-0 font-medium sm:w-44">
                {VERIFICATION_LABEL[status]}
              </dt>
              <dd className="text-muted">{VERIFICATION_HELP[status]}</dd>
            </div>
          ))}
        </dl>
      </section>

      {changelog.length > 0 ? (
        <section>
          <h2 className="text-base font-semibold">Changelog</h2>
          <ul className="mt-2 space-y-2">
            {changelog.slice(0, 10).map((entry) => (
              <li key={entry.contentVersion}>
                <p className="text-xs text-muted/80">
                  {formatDate(entry.date)} · content version{" "}
                  {entry.contentVersion}
                </p>
                <p className="text-muted">{entry.summary}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {relatedCategories.length > 0 ? (
        <section>
          <h2 className="text-base font-semibold">Related categories</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {relatedCategories.map((group) => (
              <li key={group.id}>
                <Link
                  href={`/collectibles/${group.slug}`}
                  className="row-tap inline-flex items-center rounded border border-line bg-surface px-3 text-sm transition-colors hover:border-accent/50 hover:text-accent"
                >
                  {group.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="text-xs text-muted/70">
        Last verified {formatDate(updatedAt)}.
      </p>
    </div>
  );
}
