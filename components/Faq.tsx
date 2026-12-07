import { JsonLd } from "@/components/JsonLd";
import { faqJsonLd } from "@/lib/seo";
import { ui } from "@/lib/ui";

/**
 * A question-and-answer block, plus its FAQPage structured data.
 *
 * One component for both so they are built from a single array. Google only
 * honours FAQPage markup when it matches the visible text, and writing the
 * copy twice is exactly how the two drift apart.
 *
 * House style for the `a` strings, per the project's content guidelines:
 * readable by a 13-year-old. Short sentences, plain words, one idea each. The
 * questions use the wording people actually search, which comes from SERP
 * research rather than from what reads nicely — see
 * docs/competitor-research/gap-analysis.md.
 *
 * `more` is rendered after the answer but left out of the markup, because a
 * link is not part of an answer.
 */

export type FaqEntry = {
  q: string;
  a: string;
  more?: React.ReactNode;
};

export function Faq({
  entries,
  /*
   * The default is a rendered <h2>, not a placeholder: three of the fourteen
   * callers omit `heading`, which is 40 pages. A default value is invisible
   * to a scanner that reads JSX text, which is why this one outlived the rest
   * of the chrome.
   *
   * The larger problem was the other eleven. They passed a heading built from
   * an English template, so counting rendered <h2> elements across the built
   * site found an English FAQ heading on 705 of 774 pages — ten times the
   * default's reach, and invisible to the same scanner for the same reason.
   */
  heading = ui.common.questions,
  /** Markup on a noindex page is pointless, so callers pass their own gate. */
  structured = true,
  /**
   * The route this block sits on, so the FAQ can say which page it belongs to.
   *
   * The component cannot work this out for itself — a server component has no
   * access to the route it is rendering inside — so every caller passes its own
   * `PATH`. Omitting it still renders valid markup; it just leaves the block
   * unattached, which is what all 615 of them were before.
   */
  path,
}: {
  entries: readonly FaqEntry[];
  heading?: string;
  structured?: boolean;
  path?: string;
}) {
  if (entries.length === 0) return null;

  return (
    <section className="mt-8 text-sm">
      <h2 className="text-base font-semibold">{heading}</h2>

      <div className="mt-2 space-y-3">
        {entries.map((entry) => (
          <div key={entry.q}>
            <h3 className="font-medium text-ink">{entry.q}</h3>
            <p className="mt-0.5 text-muted">
              {entry.a}
              {entry.more}
            </p>
          </div>
        ))}
      </div>

      {structured ? <JsonLd data={faqJsonLd(entries, path)} /> : null}
    </section>
  );
}
