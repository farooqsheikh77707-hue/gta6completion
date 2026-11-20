import { apiOk } from "@/lib/api";
import { apiMeta } from "@/lib/api-shapes";
import {
  getAllGroups,
  getManifest,
  getRequirementGroups,
  getTrophies,
} from "@/lib/content";

/**
 * GET /api/completion/summary
 *
 * What there is to complete, in each of the three systems — not how far
 * anyone is through them.
 *
 * The three are reported separately and are never combined, because they
 * measure different things: the game's own 35 requirements, our catalogue of
 * individually tickable entities, and the 55 trophies. A single blended
 * number would have to invent the weights between them, so there isn't one.
 *
 * `trackable` is the honest denominator for the catalogue: a category with a
 * known total but no entries anyone can tick contributes to `published`
 * totals and not to `trackable`, so a progress bar built on this cannot be
 * capped by entities that do not exist yet.
 */
export const dynamic = "force-static";

export async function GET() {
  const groups = getAllGroups();
  const requirements = getRequirementGroups().flatMap(
    (group) => group.requirements,
  );
  const trophies = getTrophies();

  const activeItems = groups
    .flatMap((group) => group.items)
    .filter((item) => item.status === "active");

  return apiOk(
    {
      official100: {
        total: requirements.filter((entry) => entry.status === "active").length,
        note: "The game's own checklist. Progress is entered per requirement and is never blended with the other systems.",
      },
      atlas: {
        trackable: activeItems.length,
        categories: groups.length,
        categoriesWithNoEntries: groups.filter(
          (group) => !group.items.some((item) => item.status === "active"),
        ).length,
        publishedTotals: groups.reduce(
          (sum, group) => sum + (group.total ?? 0),
          0,
        ),
        totalsConfirmed: groups.filter((group) => group.totalConfirmed).length,
        note: "Checked entities out of trackable entities. A category total nobody can tick yet is reported but not counted as trackable.",
      },
      trophies: {
        total: trophies.filter((trophy) => trophy.status === "active").length,
        hidden: trophies.filter(
          (trophy) => trophy.status === "active" && trophy.hidden,
        ).length,
        note: "A trophy never contributes to either of the other two systems.",
      },
    },
    apiMeta(getManifest()),
  );
}
