import { fill, ui } from "./ui";
/**
 * Shared, client-safe types. Server-only content loading lives in lib/content.ts;
 * everything here can cross the server/client boundary as plain JSON.
 */

/**
 * What level of claim we make about a fact.
 *
 * `gameplay-verified` and `confirmed-in-game` are separate on purpose.
 * "We played it" and "we read it off someone's public screenshot" are
 * different claims, and the site says which one it is.
 */
export type VerificationStatus =
  | "confirmed-in-game"
  | "officially-confirmed"
  | "gameplay-verified"
  | "community-reported"
  | "unverified"
  | "disputed";

/**
 * Statuses that count as "confirmed" for the indexing threshold and trust tag.
 *
 * `gameplay-verified` is included: an unambiguous in-game screen that we read
 * the value off is stronger evidence than three guides agreeing, which is
 * already enough to index. It still carries its own label, so a reader is
 * never told we played it.
 */
export const CONFIRMED_STATUSES: readonly VerificationStatus[] = [
  "confirmed-in-game",
  "officially-confirmed",
  "gameplay-verified",
];

export function isConfirmed(status: VerificationStatus): boolean {
  return CONFIRMED_STATUSES.includes(status);
}

/**
 * Public footage contradicts what we publish.
 *
 * A dispute is never resolved by overwriting: the conflicting claim is added,
 * the status changes, and the disagreement is shown. Disputed facts are not
 * treated as confirmed, so they stop counting toward indexing until a human
 * settles them.
 */
export function isDisputed(status: VerificationStatus): boolean {
  return status === "disputed";
}

/**
 * Whether the UI should show a verification badge.
 *
 * Only our own in-game check goes unlabelled. Everything else carries a tag,
 * including `gameplay-verified` — it counts as confirmed for indexing, but it
 * is a weaker claim than having played it, so it is never shown bare.
 */
export function needsVerificationBadge(status: VerificationStatus): boolean {
  return status !== "confirmed-in-game";
}

/** One piece of public footage we read a value off ourselves. */
export type EvidenceClaim = {
  field: string;
  value: string;
  type: "public_screenshot" | "public_video" | "official";
  /** Link to the original post. We never re-host anyone's image. */
  url: string;
  timestamp: string | null;
  /** The poster's public handle, as credit. Nothing else about them. */
  capturedBy: string | null;
  checkedAt: string;
  /** Exactly what is visible in the frame, in our own words. */
  agentNote: string;
  contradicts: boolean;
};

export type ItemStatus = "active" | "removed";

/**
 * true = counts toward 100%, false = optional, null = not known yet.
 * `null` is never treated as optional: it is excluded from the percentage and
 * flagged, which makes the whole result provisional.
 */
export type RequiredFor100 = boolean | null;

export type Verification = {
  status: VerificationStatus;
  verifiedAt: string | null;
};

/**
 * Provenance for items compiled from public sources.
 *
 * `agreement` counts PUBLICATIONS that state the same figure. It is not a
 * count of independent investigations — see `SourceIndependence`. It can be
 * fewer than `sources.length`, because a source can support one field of an
 * item without supporting the one being counted.
 */
export type Evidence = {
  sources: string[];
  agreement: number;
  conflicts: string[];
  trophyCorroborated: boolean;
  /**
   * Public footage we read values off. A separate axis from `agreement`:
   * guides saying a thing and footage showing it are never added together.
   */
  claims?: EvidenceClaim[];
};

/**
 * Whether a source is its own investigation.
 *
 * Three websites agreeing is not three independent investigations — several
 * launch-week checklists plausibly reproduce one another, and we have no way
 * to tell from the outside. So the default is `not-established`, and the UI
 * says so rather than implying independence we never checked.
 */
export type SourceIndependence =
  /** We have positive reason to treat this as its own investigation. */
  | "established"
  /** The honest default: we do not know. */
  | "not-established"
  /** It appears to restate another source. See `reproduces`. */
  | "reproduces-another";

export type SourceRecord = {
  id: string;
  name: string;
  url: string;
  /** When we read it. */
  accessedAt: string;
  /** The date the page states for itself, or null where it states none. */
  publishedAt: string | null;
  independentOrigin: SourceIndependence;
  /** Source ids this one appears to restate, where that is visible. */
  reproduces: string[];
  /** Why the independence call was made, in our own words. */
  independenceNote: string | null;
};

/**
 * How to describe `agreement` without overclaiming.
 *
 * `agreement` counts publications that state the same figure, which is a real
 * signal. It is not a count of independent confirmations, and this is the
 * wording that keeps those two things apart.
 */
/*
 * One guide agreeing needs a singular verb.
 *
 * The first Spanish version of this interpolated the noun into one template
 * and produced "Comprobado contra 1 guía que coinciden en esto." -- singular
 * noun, plural verb. English hid the problem because "guides agree" and
 * "guide agrees" differ only in the noun, which a {noun} placeholder covers;
 * Spanish inflects the verb too, so the two cases are two sentences.
 */
function crossChecked(agreement: number): string {
  return agreement === 1
    ? ui.evidence.crossCheckedOne
    : fill(ui.evidence.crossCheckedMany, { count: String(agreement) });
}

export function independenceSummary(
  agreement: number,
  sources: readonly SourceRecord[],
): string {
  const noun =
    agreement === 1 ? ui.evidence.guideOne : ui.evidence.guideMany;

  // Confident, and still not a claim of independence. The old wording —
  // "independent origin not established" — read as an apology for our own
  // work and told a reader nothing they could use. The rule it protects is
  // that we never SAY independent unless it is established, and that rule is
  // intact: "cross-checked against 3 guides that agree" claims agreement and
  // nothing more.
  if (sources.length === 0) {
    return crossChecked(agreement);
  }

  const established = sources.filter(
    (source) => source.independentOrigin === "established",
  ).length;
  const reproducing = sources.filter(
    (source) => source.independentOrigin === "reproduces-another",
  ).length;

  if (reproducing > 0) {
    return (
      fill(ui.evidence.crossCheckedRestating, {
        count: String(agreement),
        noun,
        restating: String(reproducing),
        verb:
          reproducing === 1
            ? ui.evidence.restatesOne
            : ui.evidence.restatesMany,
      })
    );
  }

  if (established === sources.length && established > 0) {
    /*
     * "Confirmado" is allowed here and nowhere near the agreement badges.
     * The rule those badges keep is that counting guides must never imply
     * anybody checked; this branch only runs where independence is
     * *established*, which is a stronger and separately earned claim. In
     * Spanish the two are one word apart, so tests/locale.test.ts asserts
     * this sentence is never equal to an agreement label.
     */
    return fill(ui.evidence.independent, {
      count: String(established),
      noun:
        established === 1
          ? ui.evidence.publicationOne
          : ui.evidence.publicationMany,
    });
  }

  return crossChecked(agreement);
}

/**
 * How many publications must agree before compiled data is treated as solid
 * enough to index, in the absence of our own in-game check. Agreement between
 * publications, not independent confirmation — see `independenceSummary`.
 */
export const CROSS_CHECK_AGREEMENT = 3;

/** Confirmed by us, or agreed on by enough published sources. */
export function isCrossChecked(evidence: Evidence | null): boolean {
  return (evidence?.agreement ?? 0) >= CROSS_CHECK_AGREEMENT;
}

/**
 * One walkthrough step. `spoiler` is per step: "drive to the marina" is safe
 * to read where the step after it is not.
 */
export type WalkthroughStep = {
  /** Short action title, rendered as the step's heading. See lib/schema.ts. */
  heading: string | null;
  text: string;
  spoiler: boolean;
  optional: boolean;
  choice: string | null;
  sourceId: string | null;
};

export type Walkthrough = {
  steps: WalkthroughStep[];
  unlockedBy: string[];
  unlocks: string[];
  rewards: string[];
  evidence: Evidence | null;
};

/**
 * A missability claim.
 *
 * `permanent: null` means sources disagree or nobody has established it.
 * Saying something is permanently lost when it might not be is the costliest
 * error here — a player will restart a playthrough over it — so the uncertain
 * case is representable rather than rounded up to `true`.
 */
export type Missable = {
  /**
   * The id of the group or item that closes the window — a mission in most
   * cases, since a mid-chapter deadline is the common one. Authored as an id
   * so the validator can prove it points at something that exists.
   */
  lockedAfter: string;
  /** That id resolved to its name, filled in when the bundle is parsed. */
  lockedAfterLabel?: string;
  permanent: boolean | null;
  doBefore: string;
  alternative: string | null;
  /** What is in dispute. Required whenever `permanent` is null. */
  dispute: string | null;
  /** Provenance for the missability claim itself, not for the entity. */
  evidence: Evidence | null;
};

export type GroupKind =
  | "chapter"
  | "collectible"
  | "activity"
  /** Discovery domains: things you find rather than complete. */
  | "catalogue";

/** Noun used in spoiler-safe placeholders, e.g. "Chapter 1 · Mission 4". */
export function itemNoun(kind: GroupKind): string {
  switch (kind) {
    case "chapter":
      return "Misión";
    case "activity":
      return "Actividad";
    default:
      return "Elemento";
  }
}

/** An item after content normalisation: group defaults already resolved. */
export type TrackedItem = {
  id: string;
  status: ItemStatus;
  name: string;
  /** Resolved from the item, falling back to its group. */
  requiredFor100: RequiredFor100;
  spoiler: boolean;
  region: string | null;
  hint: string | null;
  notes: string | null;
  character: string | null;
  /** Who hands out a side-mission strand. */
  giver: string | null;
  /** A trophy this item contributes to, where one does. */
  trophy: string | null;
  /** Atlas positions, empty until someone has a verified one. */
  locations: {
    x: number;
    y: number;
    accuracy: "exact" | "high" | "approximate" | "unknown" | "disputed";
    radius: number | null;
    regionId: string | null;
    sourceId: string | null;
    note: string | null;
  }[];
  prerequisites: string[];
  /**
   * How many are needed, for a requirement counted in units rather than ticked
   * once ("scan 200 vehicles"). null means a plain one-tick item.
   */
  target: number | null;
  missable: Missable | null;
  /** Null until we have played it or sources agree on the steps. */
  walkthrough: Walkthrough | null;
  addedIn: number;
  verifiedIn: number | null;
  verification: Verification;
  /** Null for items we confirmed ourselves rather than compiled. */
  evidence: Evidence | null;
  /** Index of this item in its group, used for the spoiler-safe placeholder. */
  ordinal: number;
};

/**
 * Chapters, collectible categories and activity categories are all "groups" so
 * that one completion engine covers the whole site.
 */
export type TrackedGroup = {
  id: string;
  name: string;
  kind: GroupKind;
  /** URL segment for /coleccionables/[category]; null when the group has no page. */
  slug: string | null;
  /** Group-level default; an item's own value overrides it. */
  requiredFor100: RequiredFor100;
  total: number | null;
  totalConfirmed: boolean;
  blurb: string | null;
  /** Where the category's own totals came from. */
  evidence: Evidence | null;
  /** The 100% requirement this category is counted through, if any. */
  trackedVia: string | null;
  /** Sub-counts inside the category, where a source breaks them out. */
  breakdown: {
    name: string;
    total: number | null;
    /** What kind of thing it is — "Baseball", "Comic" — where that applies. */
    type: string | null;
    /**
     * Whether the row is one of the classes the total is divided into, a
     * restatement of that total, or a set deliberately excluded from it.
     * Null where every row in the breakdown is the same kind of thing.
     */
    role: BreakdownRole;
    note: string | null;
  }[];
  /** The written guide for this category. See groupShape in lib/schema.ts. */
  guide: GuideSection[];
  items: TrackedItem[];
};

/**
 * What a breakdown row is, where a breakdown mixes kinds.
 *
 * "class" rows partition the category's total; "total" restates it; "excluded"
 * is a related set that deliberately does not count toward it — the 280
 * standout vehicles, the 130 weapon variants.
 */
export type BreakdownRole = "class" | "total" | "excluded" | null;

/** One section of a category's written guide, with the sources behind it. */
export type GuideSection = {
  heading: string;
  body: string;
  sourceIds: string[];
  /** Where sources disagree, said out loud rather than resolved silently. */
  conflict: string | null;
};

export type Manifest = {
  contentVersion: number;
  updatedAt: string;
};

export type ChangelogEntry = {
  contentVersion: number;
  date: string;
  summary: string;
};

/**
 * Shape version of the saved record. Lives here, not in lib/schema.ts, so the
 * client can read it without pulling Zod onto the critical path.
 *
 * 1 -> 2 added `counts` for quantity requirements.
 * 2 -> 3 moved progress inside playthroughs.
 */
export const CURRENT_STORAGE_SCHEMA = 3 as const;

export type ProgressSettings = {
  spoilers: boolean;
  hideCompleted: boolean;
};

/**
 * One independent run through the game.
 *
 * Progress belongs to a playthrough rather than to the browser, because a
 * second playthrough is a different set of answers to the same questions, not
 * more progress on the first. Playthroughs are never merged into each other.
 *
 * The data model lands before the UI deliberately: retrofitting it later would
 * mean a second migration of every player's saved progress.
 */
export type Playthrough = {
  /** Permanent once created. Share links never carry it — it is local. */
  id: string;
  name: string;
  createdAt: string;
  /** Archived playthroughs are kept and still counted, just out of the way. */
  archived: boolean;
  /**
   * The authoritative "done" set for this playthrough, including quantity
   * items that have reached their target. The completion engine reads only
   * this.
   */
  checked: string[];
  /**
   * Partial progress on quantity requirements, e.g. { "c-scans-001": 120 }.
   * Display and resume only: an entry here never makes an item count as done
   * on its own, and `checked` is kept in lockstep by lib/progress.ts.
   */
  counts: Record<string, number>;
  lastCategory: string | null;
};

export type Progress = {
  storageSchema: 3;
  lastSeenContentVersion: number;
  activePlaythroughId: string;
  /** Always at least one. The first is created by `createProgress`. */
  playthroughs: Playthrough[];
  updatedAt: string;
  /** Display preferences are the person's, not the playthrough's. */
  settings: ProgressSettings;
};

export type ProgressExport = {
  storageSchema: number;
  contentVersion: number;
  checked: string[];
  counts?: Record<string, number>;
  exportedAt?: string;
  /**
   * Which playthrough this came from. Both optional, so a file exported
   * before schema 3 still imports.
   */
  playthroughId?: string;
  playthroughName?: string;
};

/* -------------------------------------------------------------------------- */
/* Collectible cards                                                          */
/* -------------------------------------------------------------------------- */

/**
 * How many published guides agree on where a card is.
 *
 * The vocabulary is about agreement, not truth, for the reason set out under
 * `SourceIndependence` above: we cannot tell from outside whether two guides
 * looked for a card or whether one copied the other. So the UI says "3 guides
 * agree" and "1 guide only", and never "confirmed".
 */
export type SourceAgreement = "three-plus" | "two" | "one" | "conflict";

/** The cards' name for it. Same vocabulary, same rule. */
export type CardAgreement = SourceAgreement;

export type CardAccess =
  | "climb"
  | "boat_or_islands"
  | "safe"
  | "time_limited"
  | "restricted_area"
  | "break_in"
  | "alarm"
  | "tool_needed";

/** One of the publications a card's location is credited to. */
export type CardGuide = {
  id: string;
  host: string;
  label: string;
  url: string;
};

/** A second place the same card is reported to appear. */
export type CardSpawn = {
  no: number;
  location: string;
  safeLocation: string | null;
  kind: "primary" | "alternate";
};

export type Card = {
  slug: string;
  name: string;
  /** "Standard" when the card has no colour variants. */
  variant: string;
  /** In-game order, known for one set only. */
  menuOrder: number | null;
  region: string;
  regions: string[];
  location: string;
  /**
   * Wording to show in place of `location` while spoilers are hidden. Non-null
   * only where the real location names a spoiler-flagged mission.
   */
  safeLocation: string | null;
  agreement: CardAgreement;
  note: string | null;
  safeNote: string | null;
  /**
   * What a pawn shop pays, where a guide has published a figure. `null` means
   * nobody has reported one — it is never estimated from other cards.
   */
  sellPrice: number | null;
  priceNote: string | null;
  priceGuides: string[];
  access: CardAccess[];
  safeCode: string | null;
  /** `null` means the set's default availability line applies. */
  availability: { note: string; safeNote: string | null } | null;
  guides: string[];
  spawns: CardSpawn[];
};

export type CardSet = {
  slug: string;
  name: string;
  /** Baseball, Basketball, Dancers, Comic and so on. */
  type: string | null;
  total: number;
  cards: Card[];
};

/* -------------------------------------------------------------------------- */
/* Vehicles                                                                   */
/* -------------------------------------------------------------------------- */

/** One of the five tabs the game's Progress menu divides vehicles into. */
export type VehicleClass = {
  slug: string;
  name: string;
  total: number;
};

export type BaseVehicle = {
  slug: string;
  name: string;
  manufacturer: string | null;
  model: string;
  /** "'85", where a guide gives one. Part of how the game names the vehicle. */
  modelYear: string | null;
  /** Which Progress tab it sits in. */
  tab: string;
  /** The finer class inside that tab — Coupes, Muscle Cars, Trucks. */
  gameClass: string;
  /** "Base game", "Ultimate Edition", "Vintage Vice City Pack". */
  availability: string;
  /** "Randy's Wish List", "Moses request", "Military", where one applies. */
  request: string | null;
  /** True where only one guide puts it on that list. */
  requestSoleSource: boolean;
  nameAgreement: SourceAgreement;
  nameGuides: string[];
  /**
   * Where it has been seen. Null for 215 of the 277 — most are ordinary
   * traffic cars nobody has bothered to place, and a guess would be worse
   * than the gap.
   */
  whereFound: string | null;
  whereAgreement: SourceAgreement | null;
  whereNote: string | null;
  whereGuides: string[];
};

/**
 * A one-off: a uniquely painted or modified vehicle that sits in the game's
 * Standout tab and does NOT count toward the 277 you must scan.
 */
export type StandoutVehicle = {
  slug: string;
  name: string;
  /** The base model this is a version of, where the guides agree which. */
  baseModel: string | null;
  baseSlug: string | null;
  tab: string;
  gameClass: string | null;
  manufacturer: string | null;
  area: string | null;
  location: string | null;
  /** A keypad code or a tool the guides say you need. */
  access: string | null;
  availability: string;
  nameAgreement: SourceAgreement;
  locationAgreement: SourceAgreement | null;
  locationGuides: string[];
  guides: string[];
  note: string | null;
};

export type VehiclesData = {
  builtAt: string;
  note: string;
  provenance: string;
  guides: CardGuide[];
  classes: VehicleClass[];
  base: BaseVehicle[];
  standout: StandoutVehicle[];
};

export type CardsData = {
  /** The day scripts/build-cards.ts last wrote the file. */
  builtAt: string;
  note: string;
  provenance: string;
  videoNote: string;
  defaultAvailability: string;
  guides: CardGuide[];
  sets: CardSet[];
};
