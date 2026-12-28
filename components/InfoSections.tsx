import Link from "next/link";

import { VERIFICATION_HELP, VERIFICATION_LABEL } from "@/components/Badge";
import { displayName } from "@/lib/display-name";
import { collectiblePath, PATHS } from "@/lib/paths";
import { formatDate } from "@/lib/seo";
import type {
  ChangelogEntry,
  TrackedGroup,
  VerificationStatus,
} from "@/lib/types";
import { fill, ui } from "@/lib/ui";

/**
 * Reference sections that sit BELOW the tracker. The tool always comes first,
 * so a phone user reaches the checkboxes without scrolling.
 *
 * The long methodology lives on /como-funciona and is summarised everywhere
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

/**
 * Renders a template whose `{key}` placeholders become bold text.
 *
 * The emphasis falls on a badge name ("Provisional", "No se sabe si cuenta"),
 * and Spanish does not put it where English does — so the sentence cannot be
 * split at a fixed position the way the English markup did.
 */
function Emphasised({
  template,
  values,
}: {
  template: string;
  values: Record<string, string>;
}) {
  const parts = template.split(/(\{\w+\})/g);

  return (
    <>
      {parts.map((part, index) => {
        const key = /^\{(\w+)\}$/.exec(part)?.[1];
        const value = key === undefined ? undefined : values[key];
        return value === undefined ? (
          part
        ) : (
          <strong key={index}>{value}</strong>
        );
      })}
    </>
  );
}

/** Two sentences and a link. Used on every checklist page. */
export function MethodologySummary() {
  return (
    <section className="mt-10 rounded-lg border border-line bg-surface p-3 text-sm">
      <p className="text-muted">
        <Emphasised
          template={ui.info.summary}
          values={{ provisional: ui.info.provisional }}
        />
      </p>
      <Link
        href={PATHS.howItWorks}
        className="mt-1.5 inline-block font-medium hover:text-accent"
      >
        {ui.info.summaryLink}
      </Link>
    </section>
  );
}

/** The full explanation. Only rendered on /como-funciona. */
export function Methodology() {
  return (
    <div className="space-y-8 text-sm leading-relaxed">
      <section>
        <h2 className="text-base font-semibold">
          {ui.info.method.countsHeading}
        </h2>
        <p className="mt-2 text-muted">{ui.info.method.countsBody}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          {ui.info.method.countsList.map((bullet) => (
            <li key={bullet}>
              <Emphasised
                template={bullet}
                values={{
                  provisional: ui.info.provisional,
                  // From the badge itself, so the prose that explains the
                  // label cannot drift away from the label.
                  unclear: ui.badge.requirement.unclear,
                }}
              />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-base font-semibold">
          {ui.info.method.spoilersHeading}
        </h2>
        <p className="mt-2 text-muted">{ui.info.method.spoilersBody}</p>
      </section>

      <section>
        <h2 className="text-base font-semibold">
          {ui.info.method.verifiedHeading}
        </h2>
        <p className="mt-2 text-muted">{ui.info.method.verifiedBody}</p>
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
        <h2 className="text-base font-semibold">
          {ui.info.method.progressHeading}
        </h2>
        <p className="mt-2 text-muted">{ui.info.method.progressBody}</p>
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
 * The full list lives at /cambios, which is where someone who actually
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
      <h2 className="text-base font-semibold">{ui.info.recentlyUpdated}</h2>
      <ul className="mt-2 space-y-2">
        {shown.map((entry) => (
          <li key={entry.contentVersion}>
            <p className="text-xs text-muted/80">
              {formatDate(entry.date)} ·{" "}
              {fill(ui.info.contentVersion, {
                version: String(entry.contentVersion),
              })}
            </p>
            <p className="text-muted">{entry.summary}</p>
          </li>
        ))}
      </ul>

      {showAllLink && hidden > 0 ? (
        <p className="mt-3">
          <Link
            href={PATHS.changelog}
            className="font-medium text-accent hover:underline"
          >
            {fill(ui.info.allUpdates, { count: String(entries.length) })}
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
      <h2 className="text-base font-semibold">{ui.info.relatedCategories}</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {categories.map((group) => (
          <li key={group.id}>
            <Link
              href={collectiblePath(group.slug)}
              className="row-tap inline-flex items-center rounded border border-line bg-surface px-3 transition-colors hover:border-accent/50 hover:text-accent"
            >
              {displayName(group.name)}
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
      {/* The footer's sentence, not a second copy of it: the same claim
          worded two ways would eventually say two different things. */}
      {fill(ui.footer.reviewed, { date: formatDate(updatedAt) })}{" "}
      {gameplayChecked ? ui.info.partlyGameplay : ui.info.compiled}
    </p>
  );
}

/**
 * The cited sources, named with their dates.
 *
 * One component because the same markup sat in two pages already, and a
 * source line is the sort of thing that drifts: one page would end up saying
 * "comprobado el" and the other "revisado el" for the same act. `children` is
 * the page's own paragraph about what the sources are for, which does differ.
 */
export function SourceList({
  sources,
  children,
}: {
  sources: readonly {
    id: string;
    name: string;
    publishedAt?: string | null;
    accessedAt: string;
  }[];
  children?: React.ReactNode;
}) {
  if (sources.length === 0) return null;

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-base font-semibold">{ui.common.sources}</h2>
      {children}
      <ul className="mt-2 space-y-1">
        {sources.map((source) => (
          <li key={source.id} className="text-muted">
            {/* Named, not linked. See scripts/audit-html.ts for the rule
                and the reasoning. */}
            <span className="text-ink">{source.name}</span>
            <span className="text-muted/70">
              {source.publishedAt
                ? ` · ${ui.common.dated} ${formatDate(source.publishedAt)}`
                : ""}
              {` · ${ui.common.checked} `}
              {formatDate(source.accessedAt)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
