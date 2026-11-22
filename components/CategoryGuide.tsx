import type { GuideSection, SourceRecord } from "@/lib/types";

/**
 * The written guide for a collectible or activity category.
 *
 * Deliberately rendered ABOVE the checklist. Someone arriving from a search
 * for "gta 6 cocaine flamingo locations" wants to know how to recognise one
 * and how to break it open — not a filter row and a progress bar. The
 * checklist is what they use second, once they are out in the world.
 *
 * Each section names the guides it came from, and a section where sources
 * disagree says so in place rather than quietly picking a winner.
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

  return (
    <section className="mt-6">
      <h2 className="text-section font-bold tracking-tight">
        How to find {categoryName.toLowerCase()}
      </h2>

      <div className="mt-4 space-y-5">
        {sections.map((section) => {
          const cited = section.sourceIds
            .map((id) => byId.get(id))
            .filter((source): source is SourceRecord => source !== undefined);

          return (
            <article
              key={section.heading}
              className="rounded-card border border-line bg-surface p-4"
            >
              <h3 className="font-semibold text-ink">{section.heading}</h3>
              <p className="mt-1.5 text-sm text-muted">{section.body}</p>

              {section.conflict ? (
                <p className="mt-3 border-l-2 border-disputed pl-3 text-sm text-disputed">
                  <strong className="font-semibold">Sources disagree.</strong>{" "}
                  {section.conflict}
                </p>
              ) : null}

              {cited.length > 0 ? (
                <p className="mt-3 text-xs text-muted">
                  Reported by{" "}
                  {cited.map((source, index) => (
                    <span key={source.id}>
                      {index > 0 ? ", " : ""}
                      <a
                        href={source.url}
                        rel="nofollow noopener"
                        target="_blank"
                        className="underline hover:text-ink"
                      >
                        {source.name}
                      </a>
                    </span>
                  ))}
                  . Written in our own words; not confirmed in game by us.
                </p>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
