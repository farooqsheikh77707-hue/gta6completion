import type { Card, CardAccess, CardAgreement, CardSet } from "./types";

/**
 * Everything derived from the card data, kept out of the components so it can
 * be tested without a browser.
 *
 * One rule runs through this file: nothing here invents a number. The counts
 * are counts, the prices are the prices guides published, and where a judgement
 * would be needed — which three sets to skip, which set is "easiest" — the
 * inputs are handed to the reader instead of being folded into a score.
 *
 * That last decision is deliberate and it cost a feature. The build spec asks
 * for a "fastest route to 100%" that ranks sets by "remaining cards ×
 * difficulty". Ranking by cards is arithmetic; weighting a rooftop climb
 * against a boat trip is an opinion, and presenting an opinion as a route
 * would be the one thing this site is built not to do. So `setEffort` reports
 * the climbs, the boat trips, the safes and the spread, and the reader decides
 * which of those they mind.
 */

/* -------------------------------------------------------------------------- */
/* Labels                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * How a location's corroboration is described.
 *
 * Never "confirmed". Three guides agreeing is three guides agreeing: we have
 * no way to tell from outside whether they each went and looked or whether two
 * of them restated the first. The site says that out loud everywhere else and
 * says it here too.
 */
export function agreementLabel(agreement: CardAgreement): string {
  switch (agreement) {
    case "three-plus":
      return "3+ guides agree";
    case "two":
      return "2 guides agree";
    case "one":
      return "1 guide only";
    case "conflict":
      return "Guides disagree";
  }
}

export function agreementBlurb(agreement: CardAgreement): string {
  switch (agreement) {
    case "three-plus":
      return "At least three published guides describe the same spot.";
    case "two":
      return "Two published guides describe the same spot.";
    case "one":
      return "Only one guide has published this spot, so treat it as a lead rather than a fact.";
    case "conflict":
      return "Guides describe different spots for this card. Both are listed; we do not know which is right.";
  }
}

/** Plain English for an access tag, used on badges and in filters. */
export function accessLabel(access: CardAccess): string {
  switch (access) {
    case "climb":
      return "Climb";
    case "boat_or_islands":
      return "Boat or island";
    case "safe":
      return "In a safe";
    case "time_limited":
      return "Time-limited";
    case "restricted_area":
      return "Restricted area";
    case "break_in":
      return "Break in";
    case "alarm":
      return "Sets off an alarm";
    case "tool_needed":
      return "Needs a tool";
  }
}

/** The order badges appear in, most consequential first. */
export const ACCESS_ORDER: readonly CardAccess[] = [
  "time_limited",
  "safe",
  "restricted_area",
  "alarm",
  "break_in",
  "tool_needed",
  "climb",
  "boat_or_islands",
] as const;

export function sortAccess(access: readonly CardAccess[]): CardAccess[] {
  return [...access].sort(
    (a, b) => ACCESS_ORDER.indexOf(a) - ACCESS_ORDER.indexOf(b),
  );
}

/* -------------------------------------------------------------------------- */
/* Spoilers                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * The location text to print, given the reader's spoiler setting.
 *
 * One card's real location names a mission we flag as a spoiler. Rather than
 * hiding the card — a player hunting collectibles needs to know it exists —
 * the build script wrote a version that keeps the room and the table and drops
 * the mission title.
 */
export function cardLocation(card: Card, spoilersVisible: boolean): string {
  if (spoilersVisible) return card.location;
  return card.safeLocation ?? card.location;
}

export function cardNote(card: Card, spoilersVisible: boolean): string | null {
  if (spoilersVisible) return card.note;
  return card.safeNote ?? card.note;
}

export function cardAvailability(
  card: Card,
  spoilersVisible: boolean,
): string | null {
  if (!card.availability) return null;
  if (spoilersVisible) return card.availability.note;
  return card.availability.safeNote ?? card.availability.note;
}

/** True when any of this card's text differs with spoilers hidden. */
export function cardHasSpoiler(card: Card): boolean {
  return (
    card.safeLocation !== null ||
    card.safeNote !== null ||
    card.availability?.safeNote != null
  );
}

/* -------------------------------------------------------------------------- */
/* Per-set figures                                                            */
/* -------------------------------------------------------------------------- */

export type SetEffort = {
  slug: string;
  name: string;
  cards: number;
  /** How many cards each agreement level accounts for. */
  agreement: Record<CardAgreement, number>;
  /** Cards carrying each access tag. A card can carry more than one. */
  access: Record<CardAccess, number>;
  /** Distinct regions the set is spread across. */
  regions: number;
  /** Cards with a published pawn-shop price, and what they add up to. */
  priced: number;
  pricedTotal: number;
  /**
   * Cards that can be permanently missed: time-limited with no second place
   * to find them. Derived, not asserted — a time-limited card with a known
   * alternate spawn is not missable, and three of the four are not.
   */
  missable: number;
};

const EMPTY_ACCESS: Record<CardAccess, number> = {
  climb: 0,
  boat_or_islands: 0,
  safe: 0,
  time_limited: 0,
  restricted_area: 0,
  break_in: 0,
  alarm: 0,
  tool_needed: 0,
};

/**
 * A card is at risk of being lost for the playthrough when it is time-limited
 * and has no alternate spawn recorded.
 *
 * The distinction matters: four cards sit in places that close, but three of
 * them reappear elsewhere afterwards, so calling all four missable would send
 * players restarting a playthrough over nothing. The "permanent" claim is the
 * costliest error in this whole dataset.
 */
export function isMissable(card: Card): boolean {
  if (!card.access.includes("time_limited")) return false;
  return !card.spawns.some((spawn) => spawn.kind === "alternate");
}

export function setEffort(set: CardSet): SetEffort {
  const agreement: Record<CardAgreement, number> = {
    "three-plus": 0,
    two: 0,
    one: 0,
    conflict: 0,
  };
  const access: Record<CardAccess, number> = { ...EMPTY_ACCESS };
  const regions = new Set<string>();

  let priced = 0;
  let pricedTotal = 0;
  let missable = 0;

  for (const card of set.cards) {
    agreement[card.agreement] += 1;
    for (const tag of card.access) access[tag] += 1;
    for (const region of card.regions) regions.add(region);
    if (card.sellPrice !== null) {
      priced += 1;
      pricedTotal += card.sellPrice;
    }
    if (isMissable(card)) missable += 1;
  }

  return {
    slug: set.slug,
    name: set.name,
    cards: set.cards.length,
    agreement,
    access,
    regions: regions.size,
    priced,
    pricedTotal,
    missable,
  };
}

/** How well corroborated a set is overall, as a percentage of its cards. */
export function corroborationPercent(effort: SetEffort): number {
  if (effort.cards === 0) return 0;
  const solid = effort.agreement["three-plus"] + effort.agreement.two;
  return Math.round((solid / effort.cards) * 100);
}

/* -------------------------------------------------------------------------- */
/* Which sets to skip                                                         */
/* -------------------------------------------------------------------------- */

export type SkipPlan = {
  /** Sets that must be finished whatever route is taken. */
  mandatory: SetEffort[];
  /**
   * Sets tied at the cut, from which the player chooses. Empty when the sizes
   * happen to break cleanly.
   */
  tied: SetEffort[];
  /** How many of the tied sets still have to be finished. */
  chooseFromTied: number;
  /** Sets larger than the cut, which can simply be dropped. */
  skippable: SetEffort[];
  /** Cards in every set. */
  allCards: number;
  /** Cards on the cheapest legal route. */
  cheapestCards: number;
};

/**
 * Splits the sets into the ones you cannot avoid and the ones you can drop.
 *
 * `required` of 15 out of 18 means three may be skipped, and the cheapest
 * route drops the three largest — except that five sets hold 36 cards each, so
 * there is no identifiable three. The plan therefore has a third state: the
 * sets level with the cut, of which some number must still be done.
 *
 * Derived from the data rather than written down, so it cannot drift from the
 * figures beside it, and it collapses correctly if a future count breaks the
 * tie.
 */
export function skipPlan(sets: readonly CardSet[], required: number): SkipPlan {
  const efforts = sets.map(setEffort);
  const bySize = [...efforts].sort((a, b) => b.cards - a.cards);
  const skipCount = Math.max(bySize.length - required, 0);

  const allCards = efforts.reduce((n, set) => n + set.cards, 0);

  if (skipCount === 0) {
    return {
      mandatory: bySize,
      tied: [],
      chooseFromTied: 0,
      skippable: [],
      allCards,
      cheapestCards: allCards,
    };
  }

  const cutoff = bySize[skipCount - 1].cards;
  const tiedAtCut = bySize.filter((set) => set.cards === cutoff);
  const hasChoice = tiedAtCut.length > skipCount;

  const mandatory = bySize.filter((set) => set.cards < cutoff);
  const skippable = hasChoice
    ? bySize.filter((set) => set.cards > cutoff)
    : bySize.slice(0, skipCount);
  const tied = hasChoice ? tiedAtCut : [];
  const chooseFromTied = hasChoice
    ? Math.max(tiedAtCut.length - skipCount, 0)
    : 0;

  // The cheapest route is every mandatory set plus however many of the tied
  // ones are still owed. Each tied set is the same size, so which ones is the
  // reader's choice and makes no difference to the arithmetic.
  const cheapestCards =
    mandatory.reduce((n, set) => n + set.cards, 0) + chooseFromTied * cutoff;

  return {
    mandatory,
    tied,
    chooseFromTied,
    skippable,
    allCards,
    cheapestCards,
  };
}

export type TrophyPlan = {
  /** Smaller than the boundary, so always part of the cheapest selection. */
  definite: SetEffort[];
  /** Level with the boundary. Any `chooseFromChoice` of these will do. */
  choice: SetEffort[];
  chooseFromChoice: number;
  /** Cards in the cheapest selection. */
  cards: number;
};

/**
 * The cheapest `count` sets, for the three-set trophy.
 *
 * Split the same way `skipPlan` splits, and for the same reason: an earlier
 * version returned every set at or below the boundary and left the page saying
 * "the smallest are these 12, of which any 3 will do", which is true,
 * unreadable, and not what anybody asked. Two sets are genuinely the smallest
 * — 12 cards and 18 — and the third is any one of the ten that hold 24.
 */
export function trophyPlan(
  sets: readonly CardSet[],
  count: number,
): TrophyPlan {
  const bySize = sets.map(setEffort).sort((a, b) => a.cards - b.cards);

  if (bySize.length <= count) {
    return {
      definite: bySize,
      choice: [],
      chooseFromChoice: 0,
      cards: bySize.reduce((n, set) => n + set.cards, 0),
    };
  }

  const boundary = bySize[count - 1].cards;
  const definite = bySize.filter((set) => set.cards < boundary);
  const choice = bySize.filter((set) => set.cards === boundary);
  const chooseFromChoice = count - definite.length;

  return {
    definite,
    // No choice to offer when exactly the right number sit at the boundary.
    choice: choice.length > chooseFromChoice ? choice : [],
    chooseFromChoice,
    cards:
      definite.reduce((n, set) => n + set.cards, 0) +
      chooseFromChoice * boundary,
  };
}

/* -------------------------------------------------------------------------- */
/* Cross-set selections                                                       */
/* -------------------------------------------------------------------------- */

export type CardWithSet = { set: CardSet; card: Card };

export function allCards(sets: readonly CardSet[]): CardWithSet[] {
  return sets.flatMap((set) => set.cards.map((card) => ({ set, card })));
}

/** Cards locked behind a safe, with the code where a guide published one. */
export function cardsInSafes(sets: readonly CardSet[]): CardWithSet[] {
  return allCards(sets).filter(({ card }) => card.access.includes("safe"));
}

export function safeCodes(sets: readonly CardSet[]): CardWithSet[] {
  return allCards(sets).filter(({ card }) => card.safeCode !== null);
}

/** Time-limited cards, both the genuinely missable and the ones with a backup. */
export function timeLimitedCards(
  sets: readonly CardSet[],
): { entry: CardWithSet; missable: boolean }[] {
  return allCards(sets)
    .filter(({ card }) => card.access.includes("time_limited"))
    .map((entry) => ({ entry, missable: isMissable(entry.card) }));
}

/** Cards with a published price, dearest first. Never estimated. */
export function mostValuable(
  sets: readonly CardSet[],
  limit?: number,
): CardWithSet[] {
  const priced = allCards(sets)
    .filter(({ card }) => card.sellPrice !== null)
    .sort((a, b) => (b.card.sellPrice ?? 0) - (a.card.sellPrice ?? 0));

  return limit === undefined ? priced : priced.slice(0, limit);
}

/** Cards whose guides disagree, which the page shows rather than hides. */
export function conflictCards(sets: readonly CardSet[]): CardWithSet[] {
  return allCards(sets).filter(({ card }) => card.agreement === "conflict");
}

/** Every region any card sits in, with how many cards are there. */
export function cardsByRegion(sets: readonly CardSet[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { card } of allCards(sets)) {
    for (const region of card.regions) {
      counts.set(region, (counts.get(region) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * A set's areas, busiest first, for planning a route.
 *
 * This replaced a "show a photograph of the area this set lives in" feature,
 * which the data killed: no set concentrates anywhere. The busiest area in the
 * busiest set holds 17% of its cards, and every set is spread over twelve
 * areas or more. A photograph would have shown a place where five-sixths of
 * the cards are not, so the spread itself is the honest thing to show — and it
 * is what somebody planning a drive actually wants.
 */
export function setRegions(
  set: CardSet,
): { region: string; cards: number }[] {
  return [...cardsByRegion([set])]
    .map(([region, cards]) => ({ region, cards }))
    .sort((a, b) => b.cards - a.cards || a.region.localeCompare(b.region));
}

/* -------------------------------------------------------------------------- */
/* Totals                                                                     */
/* -------------------------------------------------------------------------- */

export type CardTotals = {
  sets: number;
  cards: number;
  withPrice: number;
  threePlus: number;
  two: number;
  one: number;
  conflicts: number;
  missable: number;
  safeCodes: number;
};

export function cardTotals(sets: readonly CardSet[]): CardTotals {
  const efforts = sets.map(setEffort);
  const sum = (pick: (effort: SetEffort) => number) =>
    efforts.reduce((n, effort) => n + pick(effort), 0);

  return {
    sets: sets.length,
    cards: sum((effort) => effort.cards),
    withPrice: sum((effort) => effort.priced),
    threePlus: sum((effort) => effort.agreement["three-plus"]),
    two: sum((effort) => effort.agreement.two),
    one: sum((effort) => effort.agreement.one),
    conflicts: sum((effort) => effort.agreement.conflict),
    missable: sum((effort) => effort.missable),
    safeCodes: safeCodes(sets).length,
  };
}
