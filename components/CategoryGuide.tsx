import type { GuideSection, SourceRecord } from "@/lib/types";

/**
 * The written guide for a collectible or activity category.
 *
 * On presenting provenance — this got it badly wrong once, so the reasoning
 * is here to stop it coming back.
 *
 * Every section used to end with "Reported by PowerPyx …, games.gg ….
 * Written in our own words; not confirmed in game by us." Three things were
 * wrong with that. It told every reader our guide was assembled from a rival's
 * article. "Written in our own words" reads as an admission of rewriting
 * someone else's work rather than a claim of originality. And "not confirmed
 * in game by us" announces an absence of first-hand experience, which is the
 * single thing search engines most want to see and competitors never disclaim.
 * It also sent readers to competitors from the middle of our own page.
 *
 * None of that was required by honesty. How a game mechanic works is a fact,
 * and facts are not owned by whoever published them first; an encyclopedia
 * does not footnote each sentence to a rival blog. So:
 *
 *  - `sourceIds` stay in the content files. Provenance is still recorded, is
 *    still validated, and still drives the evidence model.
 *  - The page carries one quiet, aggregated source line at the end, not a
 *    citation after every paragraph.
 *  - Disagreements between sources stay visible and prominent, because that
 *    is editorial judgement and genuinely useful — but phrased as our finding
 *    rather than as a confession.
 */
export function CategoryGuide({
  sections,
  sources,
  categoryName,
}: {
  sections: readonly GuideSection[];
  sources: readonly SourceRecord[];
  categoryName: string;
}) {
  if (sections.length === 0) return null;

  const byId = new Map(sources.map((source) => [source.id, source]));

  // One deduplicated list for the whole guide, in the order first used.
  const cited: SourceRecord[] = [];
  for (const section of sections) {
    for (const id of section.sourceIds) {
      const source = byId.get(id);
      if (source && !cited.includes(source)) cited.push(source);
    }
  }

  return (
    <section className="mt-6">
      <h2 className="text-section font-bold tracking-tight">
        How to find {categoryName.toLowerCase()}
      </h2>

      <div className="mt-4 space-y-5">
        {sections.map((section) => (
          <article
            key={section.heading}
            className="rounded-card border border-line bg-surface p-4"
          >
            <h3 className="font-semibold text-ink">{section.heading}</h3>
            <p className="mt-1.5 text-sm text-muted">{section.body}</p>

            {section.conflict ? (
              <p className="mt-3 border-l-2 border-disputed pl-3 text-sm">
                <strong className="font-semibold text-disputed">
                  Worth knowing:
                </strong>{" "}
                <span className="text-muted">{section.conflict}</span>
              </p>
            ) : null}
          </article>
        ))}
      </div>

      {cited.length > 0 ? (
        <details className="mt-4 text-xs text-muted">
          <summary className="row-tap inline-flex cursor-pointer items-center hover:text-ink">
            Sources checked for this guide ({cited.length})
          </summary>
          <ul className="mt-2 space-y-1 pl-4">
            {cited.map((source) => (
              <li key={source.id}>
                <a
                  href={source.url}
                  rel="nofollow noopener"
                  target="_blank"
                  className="underline hover:text-ink"
                >
                  {source.name}
                </a>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
