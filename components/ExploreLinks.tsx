import Link from "next/link";

export type ExploreLink = {
  href: string;
  label: string;
  /** One short line on what the reader finds there. */
  note?: string;
};

/**
 * A short block of contextual links to related pages, at the foot of a page.
 *
 * Added in the December 2026 redesign because the SEO audit found pages that
 * only one listing linked to (several regions, the 99% and true-completion
 * guides, the most valuable cards). A reader who finishes a mission guide or
 * a region page is the reader most likely to want the next step, so the links
 * go where they finish reading, with a line on what each page holds.
 */
export function ExploreLinks({
  heading = "Sigue explorando",
  links,
}: {
  heading?: string;
  links: readonly ExploreLink[];
}) {
  if (links.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="text-section">{heading}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="neon-card group flex h-full flex-col rounded-card p-4"
            >
              <span className="font-semibold text-ink group-hover:text-accent">
                {link.label}
              </span>
              {link.note ? (
                <span className="mt-1 text-sm text-muted">{link.note}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
