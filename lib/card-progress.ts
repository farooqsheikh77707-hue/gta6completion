/**
 * Which individual cards a player has found.
 *
 * This is deliberately NOT part of the `Progress` record in lib/progress.ts,
 * and the reason is worth stating because the obvious thing to do would have
 * been to add 480 ids to `checked`.
 *
 * The game counts finished sets, not loose cards. The 100% requirement is
 * "finish 15 of 18 sets", so the completion engine has eighteen things to
 * think about and the share link has eighteen bits for them. Putting 480 cards
 * into the same record would change the size of every export, push 480 ids
 * through the share-link registry, and make a player's percentage depend on
 * data the game does not track. So card ticks live in their own key, with
 * their own version number, and the tracker never reads them.
 *
 * The cost of that separation is real and the UI says so: these ticks are not
 * in the progress export yet. Wiring them in means changing the export format,
 * which is not a decision to take as a side effect of adding a checklist.
 */

export const CARD_STORAGE_KEY = "gta6-cards";

/** Bumped only if the stored shape changes. */
export const CARD_STORAGE_VERSION = 1 as const;

export type CardProgress = {
  version: typeof CARD_STORAGE_VERSION;
  /** `${setSlug}/${cardSlug}` for every card found. */
  found: string[];
};

export function emptyCardProgress(): CardProgress {
  return { version: CARD_STORAGE_VERSION, found: [] };
}

/** The key a card is stored under. Stable, and safe in a URL fragment. */
export function cardKey(setSlug: string, cardSlug: string): string {
  return `${setSlug}/${cardSlug}`;
}

/**
 * Reads a stored record, tolerating anything.
 *
 * Returns an empty record rather than throwing on malformed data: a player
 * whose storage got corrupted should see an empty checklist they can re-tick,
 * not a page that will not render. Unknown future versions are also treated as
 * empty, because guessing at a shape we do not know is how data gets lost.
 */
export function parseCardProgress(raw: string | null): CardProgress {
  if (raw === null || raw === "") return emptyCardProgress();

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return emptyCardProgress();
    }

    const record = parsed as { version?: unknown; found?: unknown };
    if (record.version !== CARD_STORAGE_VERSION) return emptyCardProgress();
    if (!Array.isArray(record.found)) return emptyCardProgress();

    const found = record.found.filter(
      (entry): entry is string => typeof entry === "string" && entry !== "",
    );

    // De-duplicated on read as well as on write, so a hand-edited record or an
    // interrupted save cannot double-count a card.
    return { version: CARD_STORAGE_VERSION, found: [...new Set(found)] };
  } catch {
    return emptyCardProgress();
  }
}

export function serialiseCardProgress(progress: CardProgress): string {
  return JSON.stringify(progress);
}

export function isCardFound(progress: CardProgress, key: string): boolean {
  return progress.found.includes(key);
}

export function toggleCard(progress: CardProgress, key: string): CardProgress {
  const found = isCardFound(progress, key)
    ? progress.found.filter((entry) => entry !== key)
    : [...progress.found, key];

  return { version: CARD_STORAGE_VERSION, found };
}

/** Marks or clears every key at once, for a whole-set button. */
export function setManyCards(
  progress: CardProgress,
  keys: readonly string[],
  found: boolean,
): CardProgress {
  if (found) {
    return {
      version: CARD_STORAGE_VERSION,
      found: [...new Set([...progress.found, ...keys])],
    };
  }

  const removing = new Set(keys);
  return {
    version: CARD_STORAGE_VERSION,
    found: progress.found.filter((entry) => !removing.has(entry)),
  };
}

/** How many of the given keys are ticked. */
export function countFound(
  progress: CardProgress,
  keys: readonly string[],
): number {
  const found = new Set(progress.found);
  let n = 0;
  for (const key of keys) if (found.has(key)) n += 1;
  return n;
}

/**
 * Keys that are stored but do not exist in the current card data.
 *
 * Surfaced rather than silently dropped. A card renamed in a CSV revision
 * would otherwise look like lost progress, and a player deserves to be told
 * "two ticks no longer match any card" instead of quietly losing them.
 */
export function orphanedKeys(
  progress: CardProgress,
  known: readonly string[],
): string[] {
  const valid = new Set(known);
  return progress.found.filter((entry) => !valid.has(entry));
}
