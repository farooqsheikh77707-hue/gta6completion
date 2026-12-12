import { PATHS } from "./paths";
import type { GroupKind } from "./types";

/** Where a group's items are listed. Collectible categories get their own page. */
export function groupHref(kind: GroupKind, slug: string | null): string {
  switch (kind) {
    case "chapter":
      return PATHS.missions;
    case "activity":
      return "/activities";
    case "catalogue":
      return slug ? `/catalogue/${slug}` : "/catalogue";
    default:
      return slug ? `/collectibles/${slug}` : "/collectibles";
  }
}
