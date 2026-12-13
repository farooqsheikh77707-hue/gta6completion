import { PATHS } from "./paths";
import type { GroupKind } from "./types";

/** Where a group's items are listed. Collectible categories get their own page. */
export function groupHref(kind: GroupKind, slug: string | null): string {
  switch (kind) {
    case "chapter":
      return PATHS.missions;
    case "activity":
      return "/actividades";
    case "catalogue":
      return slug ? `/catalogo/${slug}` : "/catalogo";
    default:
      return slug ? `/coleccionables/${slug}` : "/coleccionables";
  }
}
