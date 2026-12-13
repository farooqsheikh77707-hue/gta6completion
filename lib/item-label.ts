import { displayName } from "./display-name";
import { itemNoun } from "./types";
import type { GroupKind } from "./types";
import { missionName } from "./mission-names";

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
  return `${displayName(groupName)} · ${itemNoun(kind)} ${ordinal}`;
}

/**
 * A group's name as it reads inside a Spanish sentence.
 *
 * A generic name we translate is lower-cased at its first letter ("Lleva la
 * cuenta de tus estilos", "sets de Kenton"), which keeps the in-game words
 * inside it as written. A name with no translation is an in-game name, such
 * as "Strangers & Freaks", and stays exactly as it is.
 */
export function nameInSentence(name: string): string {
  const spanish = displayName(name);
  if (spanish === name) return name;
  return spanish.charAt(0).toLowerCase() + spanish.slice(1);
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
    /** Present on real items; it is how a mission gets its Spanish name. */
    id?: string;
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
    : item.id
      ? missionName({ id: item.id, name: item.name })
      : item.name;
}
