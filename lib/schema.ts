import { z } from "zod";

import { CURRENT_STORAGE_SCHEMA } from "./types";

/**
 * Zod schemas for every file we read and every file a user hands us.
 *
 * Content schemas are strict: an unexpected key is a typo in hand-edited JSON
 * and must fail the build rather than silently disappear.
 * User-supplied import files are lenient, so a newer export still imports.
 */

const strict = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict();

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "expected a YYYY-MM-DD date");

const isoTimestamp = z
  .string()
  .min(1)
  .refine((v) => !Number.isNaN(Date.parse(v)), "expected an ISO timestamp");

const slug = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*$/, "expected a lowercase kebab-case id");

/**
 * The English a prose field used to hold, parked beside its Spanish.
 *
 * The site reads the Spanish field and nothing reads these. They exist so the
 * Spanish conversion stays reversible: the English here is the wording the
 * cited guides actually support, and the planned English routes read it from
 * here instead of it having to be re-derived from the sources one claim at a
 * time.
 *
 * Only `trophies.json` and `requirements.json` need these. `cards.json` and
 * `vehicles.json` are generated from `data/*.csv`, whose columns were already
 * named `location_en`, so their English sits in the CSV beside the `_es`
 * column and never reaches the JSON at all.
 *
 * Declared rather than merely written in, because content schemas are strict:
 * an undeclared key fails the build. That is the right default and it is why
 * these are listed one by one below rather than waved through.
 */
const englishArchive = z.string().min(1).nullable().optional().default(null);

/** Item and group ids are permanent; keep them boring and URL-safe. */
const itemId = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*$/, "expected a lowercase kebab-case or short id");

/**
 * What level of claim we are making about a fact.
 *
 * `gameplay-verified` is deliberately NOT the same as `confirmed-in-game`.
 * The first means someone else's public footage shows it and we read the
 * value off that footage ourselves; the second means we played it. Collapsing
 * the two would have the site claim first-hand verification it does not have,
 * which is the one thing this project cannot do. They get separate labels on
 * screen for the same reason.
 */
export const verificationStatusSchema = z.enum([
  "confirmed-in-game",
  "officially-confirmed",
  "gameplay-verified",
  "community-reported",
  "unverified",
  /** Public footage contradicts what we publish. Never silently overwritten. */
  "disputed",
]);

export const itemStatusSchema = z.enum(["active", "removed"]);

/** Atlas coordinates run 0–1 across the base layer. Never geographic. */
const atlasCoordinate = z.number().min(0).max(1);

export const locationAccuracySchema = z.enum([
  "exact",
  "high",
  "approximate",
  "unknown",
  "disputed",
]);

export const verificationSchema = strict({
  status: verificationStatusSchema,
  verifiedAt: isoDate.nullable(),
});

/**
 * Where an item's information came from, for data compiled from public
 * sources rather than confirmed in game.
 *
 * `agreement` is the number of INDEPENDENT sources listing the item, which is
 * not always `sources.length` — a trophy that corroborates a mission is
 * recorded as a source but does not count as independent agreement.
 */
/**
 * One piece of public footage we read a value off ourselves.
 *
 * A claim records what was visible and where, so the judgement can be checked
 * or overturned by someone else later. It is never a copy of a guide's text
 * and never a re-host of anyone's image: `url` links to the original post, and
 * `capturedBy` credits the poster where their handle is public.
 *
 * `agentNote` is the important field. It says what is *actually visible* in
 * the frame, which is what makes a claim auditable — "the Stats page reads
 * COLLECTIBLE CARD SETS FOUND 0 / 15" can be checked; "confirms the total"
 * cannot.
 */
export const evidenceClaimSchema = strict({
  /** The field this claim is about, e.g. "total", "requirement", "tier". */
  field: z.string().min(1),
  /** The value visible in the footage, as text, exactly as shown. */
  value: z.string().min(1),
  type: z.enum(["public_screenshot", "public_video", "official"]),
  /** Link to the original post. We never re-host the image. */
  url: z.string().url(),
  /** Timestamp or chapter in a video, where that is what was read. */
  timestamp: z.string().min(1).nullable().optional().default(null),
  /** The poster's public handle, as credit. Nothing else about them. */
  capturedBy: z.string().min(1).nullable().optional().default(null),
  checkedAt: isoDate,
  /** Exactly what is visible in the frame, in our own words. */
  agentNote: z.string().min(1),
  /** True where the footage contradicts what we publish. */
  contradicts: z.boolean().optional().default(false),
});

/**
 * Where an item's information came from, for data compiled from public
 * sources rather than confirmed in game.
 *
 * `agreement` is the number of INDEPENDENT sources listing the item, which is
 * not always `sources.length` — a trophy that corroborates a mission is
 * recorded as a source but does not count as independent agreement.
 *
 * `claims` is a separate axis from `agreement`: agreement counts guides that
 * say a thing, claims record footage that shows it. Three guides agreeing is
 * weaker than one unambiguous screenshot, so the two are never added up.
 */
export const evidenceSchema = strict({
  /** Ids from content/sources.json. */
  sources: z.array(z.string().min(1)).min(1),
  agreement: z.number().int().nonnegative(),
  /** Plain-language notes where sources disagree; shown as a tag in the UI. */
  conflicts: z.array(z.string().min(1)).optional().default([]),
  /** A trophy requires this mission by name: strong supporting evidence. */
  trophyCorroborated: z.boolean().optional().default(false),
  /** Some sources redact this entry as a spoiler; others name it. */
  redactedInSomeSources: z.boolean().optional().default(false),
  /** Public footage we read values off ourselves. */
  claims: z.array(evidenceClaimSchema).optional().default([]),
});

export const sourcesFileSchema = strict({
  /** How compiled data is treated. Lives here rather than in the manifest. */
  evidencePolicy: z.string().min(1).nullable().optional().default(null),
  sources: z.array(
    strict({
      id: z.string().min(1),
      name: z.string().min(1),
      url: z.string().url(),
      /** When we read it. */
      accessedAt: isoDate,
      /**
       * The date the page states for itself (published or last updated).
       * Null where the page shows none — never inferred from when we read it.
       */
      publishedAt: isoDate.nullable().optional().default(null),
      /**
       * Whether this is its own investigation. Defaults to
       * `not-established`, because that is the truth for a source we have
       * only read: several launch-week checklists plausibly restate one
       * another and there is no way to tell from outside.
       */
      independentOrigin: z
        .enum(["established", "not-established", "reproduces-another"])
        .optional()
        .default("not-established"),
      /** Source ids this one appears to restate, where that is visible. */
      reproduces: z.array(z.string().min(1)).optional().default([]),
      independenceNote: z.string().min(1).nullable().optional().default(null),
    }),
  ),
});

/**
 * A missability claim.
 *
 * `permanent` is three-valued, and that is the important part: `null` means
 * sources disagree or nobody has established it. Telling a player something
 * is permanently lost when it might not be is the costliest kind of error
 * this site can make — they will restart a playthrough over it — so the
 * uncertain case has to be representable rather than rounded to `true`.
 *
 * Every claim carries its own evidence, separately from the entity's, because
 * "this trophy exists" and "this trophy can be missed" are different claims
 * with different support.
 */
export const missableSchema = strict({
  /** Group or item id. Validated against real ids by collectContentIssues. */
  lockedAfter: z.string().min(1),
  /** Derived from `lockedAfter` at parse time, never authored. */
  lockedAfterLabel: z.string().min(1).optional(),
  permanent: z.boolean().nullable(),
  doBefore: z.string().min(1),
  alternative: z.string().min(1).nullable(),
  /** Why it is in doubt, in our own words. Required when permanent is null. */
  dispute: z.string().min(1).nullable().optional().default(null),
  evidence: evidenceSchema.nullable().optional().default(null),
}).refine(
  (value) => value.permanent !== null || value.dispute !== null,
  {
    message:
      "a missable claim with permanent: null must say what is in dispute",
  },
);

/**
 * One step of a walkthrough, in our own words.
 *
 * `spoiler` is per step rather than per mission, because the first step of a
 * mission is usually safe to read ("drive to the marina") while a later one
 * gives the story away. A step marked spoiler stays covered even when the
 * mission's own name is visible.
 */
export const walkthroughStepSchema = strict({
  /**
   * A short action title, rendered as a heading above the step.
   *
   * Added after benchmarking against the pages that rank: our walkthrough
   * had no headings at all, so the nine steps were an unlabelled list and
   * the actual guidance was invisible to anything reading the heading
   * outline. The pages that rank make every step a heading and write it as
   * an action — "Follow CO Wilson to the counselor's office" rather than
   * "step 3".
   *
   * Write it as something a stuck player would recognise or search for.
   * Optional, because an older walkthrough without one still renders.
   */
  heading: z.string().min(1).nullable().optional().default(null),
  /** Our own description. Never copied from a guide. */
  text: z.string().min(1),
  spoiler: z.boolean().optional().default(false),
  /** A step you can skip without failing the mission. */
  optional: z.boolean().optional().default(false),
  /** A branch the player chooses between, where a mission has one. */
  choice: z.string().min(1).nullable().optional().default(null),
  sourceId: z.string().min(1).nullable().optional().default(null),
});

/**
 * A structured walkthrough. Absent until we have genuinely played the mission
 * or more than one source agrees on the steps — an invented walkthrough is
 * worse than none, because it reads exactly like a real one.
 */
export const walkthroughSchema = strict({
  steps: z.array(walkthroughStepSchema).min(1),
  /** What must be done first. Item ids, so they can be linked and checked. */
  unlockedBy: z.array(itemId).optional().default([]),
  /** What this unlocks in turn. */
  unlocks: z.array(itemId).optional().default([]),
  /** Named rewards, in our own words. */
  rewards: z.array(z.string().min(1)).optional().default([]),
  evidence: evidenceSchema.nullable().optional().default(null),
});

/**
 * `requiredFor100` is deliberately `boolean | null | undefined`:
 *   - absent  -> inherit the group's value
 *   - null    -> explicitly not known yet
 *   - boolean -> explicit
 * So it must never get a Zod `.default()`.
 */
const requiredFor100Schema = z.boolean().nullable().optional();

export const contentItemSchema = strict({
  id: itemId,
  status: itemStatusSchema,
  name: z.string().min(1),
  requiredFor100: requiredFor100Schema,
  spoiler: z.boolean().optional().default(false),
  region: z.string().min(1).nullable().optional().default(null),
  hint: z.string().min(1).nullable().optional().default(null),
  notes: z.string().min(1).nullable().optional().default(null),
  character: z.string().min(1).nullable().optional().default(null),
  category: z.string().min(1).optional(),
  /**
   * Where this item is, in atlas coordinates. Absent until someone has a
   * verified position — a marker in the wrong place is worse than no marker.
   */
  locations: z
    .array(
      strict({
        x: atlasCoordinate,
        y: atlasCoordinate,
        accuracy: locationAccuracySchema,
        radius: z.number().positive().max(1).nullable().optional().default(null),
        regionId: slug.nullable().optional().default(null),
        sourceId: z.string().min(1).nullable().optional().default(null),
        note: z.string().min(1).nullable().optional().default(null),
      }),
    )
    .optional()
    .default([]),
  /** Our own short note, distinct from a location `hint`. */
  note: z.string().min(1).nullable().optional().default(null),
  /** Strangers & Freaks: who gives the strand. */
  giver: z.string().min(1).nullable().optional().default(null),
  /** The trophy this item contributes to, where one does. */
  trophy: z.string().min(1).nullable().optional().default(null),
  prerequisites: z.array(itemId).optional().default([]),
  /** Units needed for a quantity requirement; absent means a one-tick item. */
  target: z.number().int().positive().nullable().optional().default(null),
  missable: missableSchema.nullable().optional().default(null),
  walkthrough: walkthroughSchema.nullable().optional().default(null),
  addedIn: z.number().int().positive(),
  verifiedIn: z.number().int().positive().nullable().optional().default(null),
  verification: verificationSchema,
  evidence: evidenceSchema.nullable().optional().default(null),
  /** Dev fixtures only. The production build fails if this is ever true. */
  fixture: z.boolean().optional(),
});

/** Chapters, collectible categories and activity categories share one shape. */
const groupShape = {
  id: slug,
  name: z.string().min(1),
  requiredFor100: requiredFor100Schema,
  total: z.number().int().nonnegative().nullable().optional().default(null),
  totalConfirmed: z.boolean().optional().default(false),
  blurb: z.string().min(1).nullable().optional().default(null),
  /** Our own short note on the group. */
  note: z.string().min(1).nullable().optional().default(null),
  /** Which 100% requirement this category is counted through. */
  trackedVia: itemId.nullable().optional().default(null),
  /** Sub-counts within a category, e.g. 12 of type A and 8 of type B. */
  breakdown: z
    .array(
      strict({
        name: z.string().min(1),
        total: z.number().int().nonnegative().nullable().optional().default(null),
        /**
         * What kind of thing the sub-group is — "Baseball", "Comic", and so
         * on for the card sets. Published by IGN per set and useful for
         * grouping a long list; optional because most categories have no
         * such division.
         */
        type: z.string().min(1).nullable().optional().default(null),
        /**
         * What kind of row this is, where a breakdown mixes them.
         *
         * The vehicles breakdown holds five classes that add up to the 277
         * that count, plus a restatement of that total and a separate set of
         * 280 standout vehicles that do not count. Rendered as one flat list
         * they read as seven comparable figures, and a reader adding them up
         * gets 834. The role says which is which, so the page can total the
         * classes and keep the rest apart.
         *
         * `null` means an undifferentiated list — the eighteen card sets, for
         * instance, where every row is the same kind of thing.
         */
        role: z
          .enum(["class", "total", "excluded"])
          .nullable()
          .optional()
          .default(null),
        note: z.string().min(1).nullable().optional().default(null),
      }),
    )
    .optional()
    .default([]),
  /**
   * The actual guide: how to recognise the thing, how to collect it, what the
   * counter does, what you get.
   *
   * This exists because the site had checklists and no guides. A page titled
   * "Cocaine Flamingos Locations & Checklist" carried two sentences of game
   * information and a paragraph about our sourcing. Players arriving from
   * search got nothing they came for.
   *
   * Every section cites the sources it came from, so adding one is still
   * research rather than invention. `conflict` records where sources
   * disagree, which is published rather than silently resolved.
   */
  guide: z
    .array(
      strict({
        heading: z.string().min(1),
        /** Our own words. Never a quotation from a guide. */
        body: z.string().min(40),
        sourceIds: z.array(slug).min(1),
        conflict: z.string().min(1).nullable().optional().default(null),
      }),
    )
    .optional()
    .default([]),
  evidence: evidenceSchema.nullable().optional().default(null),
  items: z.array(contentItemSchema),
};

export const contentGroupSchema = strict(groupShape);

export const manifestSchema = strict({
  contentVersion: z.number().int().positive(),
  updatedAt: isoDate,
});

export const missionsFileSchema = strict({
  /** Sources say mission order varies, so the list is a suggested order. */
  orderNote: z.string().min(1).nullable().optional().default(null),
  chapters: z.array(contentGroupSchema),
});

export const collectiblesFileSchema = strict({
  note: z.string().min(1).nullable().optional().default(null),
  categories: z.array(contentGroupSchema),
});

export const activitiesFileSchema = strict({
  note: z.string().min(1).nullable().optional().default(null),
  categories: z.array(contentGroupSchema),
});

export const changelogFileSchema = strict({
  entries: z.array(
    strict({
      contentVersion: z.number().int().positive(),
      date: isoDate,
      summary: z.string().min(1),
    }),
  ),
});

/**
 * Download size per platform/edition. Every entry must carry its source and
 * "as of" date; a platform with no verified entry is hidden in the UI rather
 * than guessed at.
 */
export const sizesFileSchema = strict({
  platforms: z.array(
    strict({
      id: slug,
      name: z.string().min(1),
      editions: z.array(
        strict({
          id: slug,
          name: z.string().min(1),
          sizeGb: z.number().positive(),
          source: z.string().url(),
          asOf: isoDate,
        }),
      ),
    }),
  ),
});

/* -------------------------------------------------------------------------- */
/* The in-game 100% requirements                                              */
/* -------------------------------------------------------------------------- */

/**
 * How a requirement is satisfied:
 *   boolean  - done or not
 *   count    - a number of things, e.g. 10 of 13 gold medals
 *   currency - an amount in USD
 */
export const requirementKindSchema = z.enum(["boolean", "count", "currency"]);

export const requirementSchema = strict({
  id: itemId,
  status: itemStatusSchema,
  name: z.string().min(1),
  type: requirementKindSchema,
  /** The amount needed. Not an integer, because currency may not be. */
  required: z.number().positive(),
  /**
   * How many exist in total, where that is known and larger than `required`
   * (10 of 13 gold medals). null means unbounded or unknown — WAiNK needs 100
   * scans out of an unknown total.
   */
  totalAvailable: z.number().positive().nullable().optional().default(null),
  /**
   * The in-game menu path where a player can read their current count, so
   * they can copy it into the tracker. Null where no source documents it:
   * a guessed menu path would send someone hunting through menus that may
   * not exist.
   */
  menuPath: z.string().min(1).nullable().optional().default(null),
  /** Our own words on how the requirement unlocks or is satisfied. */
  unlockNote: z.string().min(1).nullable().optional().default(null),
  unlockNoteEn: englishArchive,
  notes: z.string().min(1).nullable().optional().default(null),
  /**
   * Satisfied automatically from tracked items rather than entered by hand.
   * "missions" means every mission with requiredFor100: true is checked.
   */
  derivedFrom: z.enum(["missions"]).nullable().optional().default(null),
  addedIn: z.number().int().positive(),
  verifiedIn: z.number().int().positive().nullable().optional().default(null),
  verification: verificationSchema,
  evidence: evidenceSchema.nullable().optional().default(null),
  fixture: z.boolean().optional(),
});

export const requirementGroupSchema = strict({
  id: slug,
  name: z.string().min(1),
  blurb: z.string().min(1).nullable().optional().default(null),
  blurbEn: englishArchive,
  /**
   * The share of in-game completion this group is reported to carry. Shown
   * only as "reported", never used to compute a blended percentage: how the
   * game actually weights requirements inside a group is not known.
   */
  weightPercent: z.number().nonnegative().nullable().optional().default(null),
  weightEvidence: evidenceSchema.nullable().optional().default(null),
  requirements: z.array(requirementSchema),
});

export const requirementsFileSchema = strict({
  groups: z.array(requirementGroupSchema),
});

/* -------------------------------------------------------------------------- */
/* Trophies and achievements                                                  */
/* -------------------------------------------------------------------------- */

export const trophyTierSchema = z.enum([
  "platinum",
  "gold",
  "silver",
  "bronze",
]);

/**
 * The counter a trophy reads, where the tracker already counts the same thing.
 *
 * This is the one link in the trophy data that is authored rather than derived,
 * and it is deliberately the weakest kind of claim: not "the game works this
 * way" but "our stunts counter and this trophy's wording are about stunts". No
 * source is cited because none is needed — both strings are published, and the
 * UI shows them next to each other so a reader can check the reading in a
 * glance. That is why there is no `agreement` here and never should be.
 *
 * Mission and chapter links are NOT authored here. Those are derived from the
 * trophy's own wording in lib/trophy-roadmap.ts, because they can be, and a
 * derived link cannot drift from the text the way a typed one can.
 */
export const trophyTracksSchema = strict({
  /**
   * One of the 35, by id. Exactly one of this and `groupId` is set, which
   * collectContentIssues enforces — a `tracks` naming neither counts nothing.
   */
  requirementId: z.string().min(1).nullable().optional().default(null),
  /**
   * A tracked group instead, for the one trophy counted in items that no
   * requirement counts: Strangers & Freaks strands are not part of 100%.
   */
  groupId: z.string().min(1).nullable().optional().default(null),
  /**
   * What the trophy itself asks for. Null where it asks for every one of
   * them, which resolves against the group or requirement's own total rather
   * than being written out, so the two cannot disagree.
   */
  need: z.number().int().positive().nullable().optional().default(null),
  /**
   * Where the two counters may not count exactly the same things. Shown to the
   * reader, because a trophy that arrives earlier than our arithmetic says is
   * a pleasant surprise, and one that arrives later is a wasted drive.
   */
  caveat: z.string().min(1).nullable().optional().default(null),
  caveatEn: englishArchive,
});

export const trophySchema = strict({
  id: itemId,
  status: itemStatusSchema,
  name: z.string().min(1),
  tier: trophyTierSchema,
  /**
   * Hidden on the trophy list in game. These are almost all story beats, so
   * the UI treats hidden as spoiler-sensitive.
   */
  hidden: z.boolean().optional().default(false),
  /**
   * How it unlocks, in our own words. Null where no source states a
   * requirement — several hidden trophies only show flavour text.
   */
  requirement: z.string().min(1).nullable().optional().default(null),
  requirementEn: englishArchive,
  /**
   * Whether this trophy can be locked out of a playthrough. Absent means no
   * source raises it, which is not the same as "safe" — it means unexamined.
   */
  missable: missableSchema.nullable().optional().default(null),
  /**
   * The counter this trophy reads, where the tracker counts the same thing.
   * Null for the 27 that nothing here can follow — a one-off feat, or a
   * requirement no source states at all.
   */
  tracks: trophyTracksSchema.nullable().optional().default(null),
  addedIn: z.number().int().positive(),
  verifiedIn: z.number().int().positive().nullable().optional().default(null),
  verification: verificationSchema,
  evidence: evidenceSchema.nullable().optional().default(null),
  fixture: z.boolean().optional(),
});

/**
 * What another guide claims about platinum difficulty or time.
 *
 * We publish none of our own, because we have not played the game to the end
 * and those two numbers are the ones a reader plans a week around. But two
 * guides do publish them, and a page that stays silent reads as a page that
 * never looked. So each claim is recorded with who made it, what it rests on,
 * and why it might be wrong — which is more use than the bare number either
 * of them prints.
 *
 * `weakness` is required, not optional. A claim we cannot find a weakness in
 * is a claim we have not examined, and the honest move then is to adopt it
 * rather than file it here as somebody else's guess.
 */
export const trophyEstimateSchema = strict({
  kind: z.enum(["platinum-time", "platinum-difficulty"]),
  /** The figure as that source states it, in its own terms. */
  label: z.string().min(1),
  labelEn: englishArchive,
  /** Validated against content/sources.json by collectContentIssues. */
  sourceId: z.string().min(1),
  /** What the source says the figure rests on. */
  basis: z.string().min(1),
  basisEn: englishArchive,
  /** Why a reader should not treat it as settled. */
  weakness: z.string().min(1),
  weaknessEn: englishArchive,
});

/**
 * The Xbox side of the same list.
 *
 * "GTA 6 achievements" is a different search from "GTA 6 trophies" and the
 * answer is not quite the same: there is no platinum on Xbox. Totals only —
 * we do not publish per-achievement Gamerscore, because we have not read it
 * off a console ourselves and transcribing 55 values out of a competitor's
 * table would be taking their work and calling it data.
 */
export const trophyXboxSchema = strict({
  achievements: z.number().int().positive(),
  gamerscore: z.number().int().positive(),
  /** What stands in for the platinum, in a sentence. */
  platinumEquivalent: z.string().min(1),
  platinumEquivalentEn: englishArchive,
  /** Whether any need online play or DLC. */
  allOffline: z.boolean(),
  sources: z.array(z.string().min(1)).min(1),
});

export const trophiesFileSchema = strict({
  note: z.string().min(1).nullable().optional().default(null),
  noteEn: englishArchive,
  trophies: z.array(trophySchema),
  estimates: z.array(trophyEstimateSchema).optional().default([]),
  xbox: trophyXboxSchema.nullable().optional().default(null),
});

/* -------------------------------------------------------------------------- */
/* Map                                                                        */
/* -------------------------------------------------------------------------- */

/** A point in atlas space, never geographic. */
export const atlasPointSchema = strict({
  x: atlasCoordinate,
  y: atlasCoordinate,
});

export const regionsFileSchema = strict({
  /** The transform these shapes were authored against. */
  coordinateSystem: z.literal("atlas_map_v1"),
  /** Says in the data itself that these shapes are not real geography. */
  schematic: z.literal(true),
  note: z.string().min(1).nullable().optional().default(null),
  regions: z.array(
    strict({
      id: slug,
      name: z.string().min(1),
      shape: z.array(atlasPointSchema).min(3),
      blurb: z.string().min(1).nullable().optional().default(null),
      evidence: evidenceSchema.nullable().optional().default(null),
    }),
  ),
});

/**
 * How many published guides say the same thing about a card's location.
 *
 * Deliberately not called "confirmed". The site's rule, set out in
 * lib/types.ts, is that several guides agreeing is not several independent
 * investigations — launch-week checklists plausibly restate one another and we
 * cannot tell from outside. So this records agreement and the UI says
 * "3 guides agree", never "confirmed".
 */
export const cardAgreementSchema = z.enum([
  "three-plus",
  "two",
  "one",
  "conflict",
]);

/**
 * How a card is reached, derived from the location wording by
 * scripts/build-cards.ts. Used for filters like "needs a boat".
 */
export const cardAccessSchema = z.enum([
  "climb",
  "boat_or_islands",
  "safe",
  "time_limited",
  "restricted_area",
  "break_in",
  "alarm",
  "tool_needed",
]);

const cardSchema = strict({
  slug: slug,
  name: z.string().min(1),
  /** "Standard" where a card has no colour variant. */
  variant: z.string().min(1),
  /** In-game collection order, known only for Vice City Flamingos. */
  menuOrder: z.number().int().positive().nullable(),
  region: z.string().min(1),
  /** `region` split up, for filtering when a card spans two areas. */
  regions: z.array(z.string().min(1)).min(1),
  location: z.string().min(1),
  /**
   * Shown instead of `location` while spoilers are hidden, for the one card
   * whose location names a spoiler-flagged mission.
   */
  safeLocation: z.string().min(1).nullable(),
  agreement: cardAgreementSchema,
  note: z.string().min(1).nullable(),
  safeNote: z.string().min(1).nullable(),
  /** Pawn-shop price, only where a guide published one. Never estimated. */
  sellPrice: z.number().int().positive().nullable(),
  priceNote: z.string().min(1).nullable(),
  priceGuides: z.array(slug),
  access: z.array(cardAccessSchema),
  safeCode: z.string().min(1).nullable(),
  availability: strict({
    note: z.string().min(1),
    safeNote: z.string().min(1).nullable(),
  }).nullable(),
  /** At least one, or we would not be publishing the location. */
  guides: z.array(slug).min(1),
  /** Only present for the cards that appear in more than one place. */
  spawns: z.array(
    strict({
      no: z.number().int().positive(),
      location: z.string().min(1),
      safeLocation: z.string().min(1).nullable(),
      kind: z.enum(["primary", "alternate"]),
    }),
  ),
});

export const cardsFileSchema = strict({
  /** Written by scripts/build-cards.ts, so it cannot go stale by neglect. */
  builtAt: isoDate,
  note: z.string().min(1),
  provenance: z.string().min(1),
  videoNote: z.string().min(1),
  /** The availability line almost every card shares, stored once. */
  defaultAvailability: z.string().min(1),
  guides: z.array(
    strict({
      id: slug,
      host: z.string().min(1),
      label: z.string().min(1),
      url: z.string().url(),
    }),
  ),
  /**
   * Empty is valid so a checkout that has not run `npm run build:cards` still
   * parses. The cross-file check in lib/content-core.ts is what insists the
   * eighteen published sets each have their cards.
   */
  sets: z.array(
    strict({
      slug: slug,
      name: z.string().min(1),
      type: z.string().min(1).nullable(),
      total: z.number().int().positive(),
      cards: z.array(cardSchema).min(1),
    }),
  ),
});

/**
 * Vehicles: the 277 base models that count toward 100%, and the standout
 * one-offs that do not.
 *
 * `whereFound` is nullable on purpose and most of them are null. A vehicle
 * with no published spawn says so; it never gets a plausible-sounding guess.
 */
const guideSchema = strict({
  id: slug,
  host: z.string().min(1),
  label: z.string().min(1),
  url: z.string().url(),
});

const baseVehicleSchema = strict({
  slug: slug,
  name: z.string().min(1),
  manufacturer: z.string().min(1).nullable(),
  model: z.string().min(1),
  modelYear: z.string().min(1).nullable(),
  tab: slug,
  gameClass: z.string().min(1),
  availability: z.string().min(1),
  request: z.string().min(1).nullable(),
  requestSoleSource: z.boolean(),
  nameAgreement: cardAgreementSchema,
  /** At least one, or we would not be publishing the name. */
  nameGuides: z.array(slug).min(1),
  whereFound: z.string().min(1).nullable(),
  whereAgreement: cardAgreementSchema.nullable(),
  whereNote: z.string().min(1).nullable(),
  whereGuides: z.array(slug),
});

const standoutVehicleSchema = strict({
  slug: slug,
  name: z.string().min(1),
  baseModel: z.string().min(1).nullable(),
  baseSlug: slug.nullable(),
  tab: slug,
  gameClass: z.string().min(1).nullable(),
  manufacturer: z.string().min(1).nullable(),
  area: z.string().min(1).nullable(),
  location: z.string().min(1).nullable(),
  access: z.string().min(1).nullable(),
  availability: z.string().min(1),
  nameAgreement: cardAgreementSchema,
  locationAgreement: cardAgreementSchema.nullable(),
  locationGuides: z.array(slug),
  guides: z.array(slug),
  note: z.string().min(1).nullable(),
});

export const vehiclesFileSchema = strict({
  /** Written by scripts/build-vehicles.ts, so it cannot go stale by neglect. */
  builtAt: isoDate,
  note: z.string().min(1),
  provenance: z.string().min(1),
  guides: z.array(guideSchema),
  classes: z.array(
    strict({
      slug: slug,
      name: z.string().min(1),
      total: z.number().int().nonnegative(),
    }),
  ),
  /**
   * Empty is valid so a checkout that has not run `npm run build:vehicles`
   * still parses. The cross-file check in lib/content-core.ts is what insists
   * the published class totals have vehicles behind them.
   */
  base: z.array(baseVehicleSchema),
  standout: z.array(standoutVehicleSchema),
});

export const progressSettingsSchema = strict({
  spoilers: z.boolean(),
  hideCompleted: z.boolean(),
});

/** Shape of the single localStorage record, after migration. */
export const playthroughSchema = strict({
  id: z.string().min(1),
  name: z.string().min(1),
  createdAt: isoTimestamp,
  archived: z.boolean(),
  checked: z.array(z.string().min(1)),
  counts: z.record(z.string().min(1), z.number().int().nonnegative()),
  lastCategory: z.string().nullable(),
});

/**
 * Must stay in lockstep with `isStoredProgress` in lib/progress.ts, which is
 * the hand-written version that reads saved progress without pulling Zod onto
 * the critical path. tests/progress.test.ts asserts the two accept and reject
 * exactly the same inputs.
 */
export const progressSchema = strict({
  storageSchema: z.literal(CURRENT_STORAGE_SCHEMA),
  lastSeenContentVersion: z.number().int().nonnegative(),
  activePlaythroughId: z.string().min(1),
  /** At least one: the rest of the app reads the active one unconditionally. */
  playthroughs: z.array(playthroughSchema).min(1),
  updatedAt: isoTimestamp,
  settings: progressSettingsSchema,
})
  .refine(
    (value) =>
      new Set(value.playthroughs.map((entry) => entry.id)).size ===
      value.playthroughs.length,
    { message: "playthrough ids must be unique" },
  )
  .refine(
    (value) =>
      value.playthroughs.some((entry) => entry.id === value.activePlaythroughId),
    { message: "activePlaythroughId must name a playthrough that exists" },
  );

/**
 * Export/import file. Lenient on purpose: unknown keys are ignored so a file
 * written by a later version of the site still imports here.
 */
export const progressExportSchema = z.object({
  storageSchema: z.number().int().positive(),
  /** Informational only: the ids in `checked` are what actually restores progress. */
  contentVersion: z.number().int().nonnegative().optional().default(0),
  checked: z.array(z.string().min(1)),
  /** Absent in files written before quantity requirements existed. */
  counts: z
    .record(z.string().min(1), z.number().int().nonnegative())
    .optional()
    .default({}),
  exportedAt: z.string().optional(),
  /**
   * Which playthrough the file came from. Both optional, so a file exported
   * before playthroughs existed still imports.
   */
  playthroughId: z.string().min(1).optional(),
  playthroughName: z.string().min(1).optional(),
});

export { CURRENT_STORAGE_SCHEMA };

export type ContentItemInput = z.input<typeof contentItemSchema>;
export type ContentItem = z.output<typeof contentItemSchema>;
export type ContentGroup = z.output<typeof contentGroupSchema>;
export type ManifestFile = z.output<typeof manifestSchema>;
export type MissionsFile = z.output<typeof missionsFileSchema>;
export type CollectiblesFile = z.output<typeof collectiblesFileSchema>;
export type ActivitiesFile = z.output<typeof activitiesFileSchema>;
export type ChangelogFile = z.output<typeof changelogFileSchema>;
export type SizesFile = z.output<typeof sizesFileSchema>;
export type SourcesFile = z.output<typeof sourcesFileSchema>;
export type Evidence = z.output<typeof evidenceSchema>;
export type RequirementsFile = z.output<typeof requirementsFileSchema>;
export type RequirementRecord = z.output<typeof requirementSchema>;
export type RequirementGroupRecord = z.output<typeof requirementGroupSchema>;
export type TrophiesFile = z.output<typeof trophiesFileSchema>;
export type TrophyRecord = z.output<typeof trophySchema>;
export type TrophyTracksRecord = z.output<typeof trophyTracksSchema>;
export type TrophyEstimate = z.output<typeof trophyEstimateSchema>;
export type TrophyXbox = z.output<typeof trophyXboxSchema>;
