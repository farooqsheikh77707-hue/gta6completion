import { itemNoun } from "./types";
import type { GroupKind } from "./types";

/**
 * One definition of what an item is called on screen, so the checklist, the
 * search filter and the "what's new" panel can never disagree about whether a
 * name is currently hidden.
 */

export function spoilerPlaceholder(
  groupName: string,
  kind: GroupKind,
  ordinal: number,
): string {
  return `${groupName} · ${itemNoun(kind)} ${ordinal}`;
}

/** True when spoiler mode should hide this item's real name right now. */
export function isSpoilerHidden(
  spoiler: boolean,
  spoilersOn: boolean,
  checked: boolean,
): boolean {
  // Checking an item reveals it: you have already seen it.
  return spoiler && spoilersOn && !checked;
}

export function itemLabel(
  item: {
    name: string;
    spoiler: boolean;
    ordinal: number;
  },
  groupName: string,
  kind: GroupKind,
  spoilersOn: boolean,
  checked: boolean,
): string {
  return isSpoilerHidden(item.spoiler, spoilersOn, checked)
    ? spoilerPlaceholder(groupName, kind, item.ordinal)
    : item.name;
}
