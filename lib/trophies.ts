import type { TrophyTracksRecord } from "./schema";
import { ui } from "./ui";
import type { Evidence, Missable } from "./types";

/**
 * Trophies and achievements — the third completion system.
 *
 * Reported out of 55, kept entirely separate from the official 100%
 * requirements and from the Atlas catalogue. A trophy never contributes to
 * either, and no number here is ever blended with them.
 */

export type TrophyTier = "platinum" | "gold" | "silver" | "bronze";

export type Trophy = {
  id: string;
  status: "active" | "removed";
  name: string;
  tier: TrophyTier;
  /** Hidden in game. Treated as spoiler-sensitive, because nearly all are story beats. */
  hidden: boolean;
  /** How it unlocks, in our own words, or null where no source states one. */
  requirement: string | null;
  /**
   * The same sentence in English, kept because it is also an input.
   *
   * `trophyTarget` reads this one, not `requirement`: it matches the prose
   * against English patterns to work out which chapter or mission a trophy
   * points at. Translating `requirement` without this took the resolved count
   * from 26 of 55 to zero. Optional because nothing outside that parser wants
   * it, and null for the trophies whose requirement no source states.
   */
  requirementEn?: string | null;
  /**
   * Whether it can be locked out of a playthrough. Null means no source
   * raises it, which means unexamined rather than safe.
   */
  missable: Missable | null;
  /**
   * The tracked counter this trophy reads, where one counts the same thing.
   * See trophyTracksSchema for why this is authored and mission links are not.
   */
  tracks: TrophyTracksRecord | null;
  addedIn: number;
  verifiedIn: number | null;
  verification: { status: string; verifiedAt: string | null };
  evidence: Evidence | null;
};

export const TIER_ORDER: TrophyTier[] = [
  "platinum",
  "gold",
  "silver",
  "bronze",
];

/*
 * PlayStation's own Spanish names for the tiers. These are not a free
 * translation choice -- the console shows "Platino", "Oro", "Plata" and
 * "Bronce", and a tracker that invented its own words would not match what
 * the player is looking at.
 */
export const TIER_LABEL: Record<TrophyTier, string> = ui.trophies.tier;

export type TrophyTierSummary = {
  tier: TrophyTier;
  earned: number;
  total: number;
};

export type TrophySummary = {
  earned: number;
  total: number;
  /** Hidden trophies earned, so the UI can report progress without naming them. */
  hiddenEarned: number;
  hiddenTotal: number;
  tiers: TrophyTierSummary[];
};

export function summariseTrophies(
  trophies: readonly Trophy[],
  checked: ReadonlySet<string>,
): TrophySummary {
  const active = trophies.filter((trophy) => trophy.status === "active");
  const earned = active.filter((trophy) => checked.has(trophy.id));
  const hidden = active.filter((trophy) => trophy.hidden);

  return {
    earned: earned.length,
    total: active.length,
    hiddenEarned: hidden.filter((trophy) => checked.has(trophy.id)).length,
    hiddenTotal: hidden.length,
    tiers: TIER_ORDER.map((tier) => {
      const inTier = active.filter((trophy) => trophy.tier === tier);
      return {
        tier,
        earned: inTier.filter((trophy) => checked.has(trophy.id)).length,
        total: inTier.length,
      };
    }).filter((summary) => summary.total > 0),
  };
}

/**
 * The platinum is awarded for earning every other trophy, so it follows from
 * the rest rather than being earned separately.
 */
export function platinumIsDerived(trophies: readonly Trophy[]): Trophy | null {
  return trophies.find((trophy) => trophy.tier === "platinum") ?? null;
}

export function isPlatinumEarned(
  trophies: readonly Trophy[],
  checked: ReadonlySet<string>,
): boolean {
  const others = trophies.filter(
    (trophy) => trophy.status === "active" && trophy.tier !== "platinum",
  );
  return others.length > 0 && others.every((trophy) => checked.has(trophy.id));
}
