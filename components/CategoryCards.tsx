import Link from "next/link";

import { Icon, categoryIcon } from "@/components/Icon";
import { displayName } from "@/lib/display-name";
import type { TrackedGroup } from "@/lib/types";

/**
 * The category index, for a hub where nothing can be ticked yet.
 *
 * The hub used to render the full checklist interface over every category:
 * a search box, a "Show all" filter, a progress bar reading 2% and a row of
 * "0 of 0" counts. All of that is machinery for ticking things off, and
 * there was nothing to tick. It made an empty page look broken rather than
 * unfinished.
 *
 * So when no category has a single item, the hub shows what it actually has:
 * each category, what it is, how many exist, and whether there is a guide to
 * read. The checklist comes back by itself the moment any category gains
 * items, because the hub chooses between them on the data.
 */
export function CategoryCards({
  groups,
  hrefFor,
}: {
  groups: readonly TrackedGroup[];
  hrefFor: (group: TrackedGroup) => string | null;
}) {
  return (
    <ul className="mt-5 grid gap-3 sm:grid-cols-2">
      {groups.map((group) => {
        const href = hrefFor(group);
        const hasGuide = group.guide.length > 0;

        const card = (
          <>
            <span className="flex items-baseline justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold text-ink">
                <Icon
                  name={categoryIcon(group.slug)}
                  className="size-5 shrink-0 text-accent-2"
                />
                {displayName(group.name)}
              </span>
              <span className="shrink-0 text-sm text-muted tabular-nums">
                {group.total === null ? "total desconocido" : group.total}
              </span>
            </span>

            {group.blurb ? (
              <span className="mt-2 block text-sm text-muted">
                {group.blurb}
              </span>
            ) : null}

            <span className="mt-3 block text-sm font-medium text-accent">
              {hasGuide
                ? `Leer la guía →`
                : href
                  ? "Abrir la categoría →"
                  : ""}
            </span>

            {!hasGuide ? (
              <span className="mt-1 block text-xs text-muted">
                Todavía no hay guía escrita, ni una lista completa publicada en ningún sitio.
              </span>
            ) : null}
          </>
        );

        return (
          <li key={group.id}>
            {href ? (
              <Link
                href={href}
                className="flex h-full flex-col rounded-card border border-line bg-surface p-4 transition-colors hover:border-line-strong"
              >
                {card}
              </Link>
            ) : (
              <div className="flex h-full flex-col rounded-card border border-line bg-surface p-4">
                {card}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
