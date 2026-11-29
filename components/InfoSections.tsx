import Link from "next/link";

import { VERIFICATION_HELP, VERIFICATION_LABEL } from "@/components/Badge";
import { formatDate } from "@/lib/seo";
import type {
  ChangelogEntry,
  TrackedGroup,
  VerificationStatus,
} from "@/lib/types";

/**
 * Reference sections that sit BELOW the tracker. The tool always comes first,
 * so a phone user reaches the checkboxes without scrolling.
 *
 * The long methodology lives on /how-it-works and is summarised everywhere
 * else: repeating it in full on every checklist page was duplicate boilerplate
 * competing with the one thing each page should be unique for.
 */

/**
 * Strongest claim first. Every status must appear: this is the page that
 * explains what each label means, so a missing one is a label the reader
 * sees on an item and cannot look up. A test asserts the list is complete.
 */
export const STATUS_ORDER: VerificationStatus[] = [
  "confirmed-in-game",
  "officially-confirmed",
  "gameplay-verified",
  "community-reported",
  "unverified",
  "disputed",
];

/** Two sentences and a link. Used on every checklist page. */
export function MethodologySummary() {
  return (
    <section className="mt-10 rounded-lg border border-line bg-surface p-3 text-sm">
      <p className="text-muted">
        The percentage counts confirmed required items only. Anything whose
        requirement or total is still unconfirmed is labelled{" "}
        <strong>Provisional</strong>, and every item shows where its
        information came from.
      </p>
      <Link
        href="/how-it-works"
        className="mt-1.5 inline-block font-medium hover:text-accent"
      >
        How completion, spoilers and verification work →
      </Link>
    </section>
  );
}

/** The full explanation. Only rendered on /how-it-works. */
export function Methodology() {
  return (
    <div className="space-y-8 text-sm leading-relaxed">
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
          <li>
            Until required items are published, the result stays{" "}
            <strong>Provisional</strong>. Knowing nothing is not the same as
            having confirmed that nothing is required.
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
          trusting. Nothing is published here just because another site lists
          it — published guides already disagree with each other on some
          counts.
        </p>
        <dl className="mt-2 space-y-1.5">
          {STATUS_ORDER.map((status) => (
            <div
              key={status}
              className="flex flex-col gap-0.5 sm:flex-row sm:gap-2"
            >
              <dt className="shrink-0 font-medium sm:w-44">
                {VERIFICATION_LABEL[status]}
              </dt>
              <dd className="text-muted">{VERIFICATION_HELP[status]}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="text-base font-semibold">Where your progress lives</h2>
        <p className="mt-2 text-muted">
          In your browser, and nowhere else. There is no account and no server
          copy, so clearing your browser data clears your progress — export a
          backup if it matters. A share link carries your checked items inside
          the link itself; opening someone else&rsquo;s link never changes your
          own progress.
        </p>
      </section>
    </div>
  );
}

/**
 * Recent changes, and not many of them.
 *
 * This used to print ten entries unconditionally. On the homepage that came
 * to about three quarters of the page's body text — the design audit lists
 * "the changelog no longer dominates the homepage" as an acceptance
 * criterion, and measuring the live page confirmed it was failing. The
 * summaries have also grown long, which made it worse the more carefully
 * each one was written.
 *
 * So the count is the caller's decision, and the homepage asks for three.
 * The full list lives at /changelog, which is where someone who actually
 * wants the history is going.
 */
export function Changelog({
  entries,
  limit = 10,
  showAllLink = false,
}: {
  entries: readonly ChangelogEntry[];
  limit?: number;
  /** Link on to the full history, for a page showing only the newest few. */
  showAllLink?: boolean;
}) {
  if (entries.length === 0) return null;

  const shown = entries.slice(0, limit);
  const hidden = entries.length - shown.length;

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-base font-semibold">Recently updated</h2>
      <ul className="mt-2 space-y-2">
        {shown.map((entry) => (
          <li key={entry.contentVersion}>
            <p className="text-xs text-muted/80">
              {formatDate(entry.date)} · content version {entry.contentVersion}
            </p>
            <p className="text-muted">{entry.summary}</p>
          </li>
        ))}
      </ul>

      {showAllLink && hidden > 0 ? (
        <p className="mt-3">
          <Link
            href="/changelog"
            className="font-medium text-accent hover:underline"
          >
            All {entries.length} updates →
          </Link>
        </p>
      ) : null}
    </section>
  );
}

export function RelatedCategories({
  categories,
}: {
  categories: readonly TrackedGroup[];
}) {
  if (categories.length === 0) return null;

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-base font-semibold">Related categories</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {categories.map((group) => (
          <li key={group.id}>
            <Link
              href={`/collectibles/${group.slug}`}
              className="row-tap inline-flex items-center rounded border border-line bg-surface px-3 transition-colors hover:border-accent/50 hover:text-accent"
            >
              {group.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * "Last verified" was wrong, and it was on every page.
 *
 * Verified means tested. What actually happens is that published guides are
 * read and compared against each other, which is research — useful, and not
 * the same thing. A reader seeing "last verified" reasonably concludes
 * somebody here played the mission and checked. Nobody has.
 *
 * The two states are now separate: when the sources were last reviewed, and
 * whether anything was confirmed in game. The second is the honest answer to
 * a question readers are entitled to ask, and no competitor answers it.
 */
export function LastVerified({
  updatedAt,
  /** Set where something on the page WAS read off real footage. */
  gameplayChecked = false,
}: {
  updatedAt: string;
  gameplayChecked?: boolean;
}) {
  return (
    <p className="mt-8 text-xs text-muted/70">
      Sources last reviewed {formatDate(updatedAt)}.{" "}
      {gameplayChecked
        ? "Parts of this page were read off published gameplay footage; the rest is compiled from guides."
        : "Compiled from published guides and compared against each other. Not tested in game by us."}
    </p>
  );
}
