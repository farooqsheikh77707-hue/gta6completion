/**
 * APPEND-ONLY ordered list of every item id ever issued.
 *
 * An item's position in this array is its bit index in a share link, so the
 * rules are absolute:
 *
 *   1. Never reuse an id.
 *   2. Never reorder or remove an entry. A removed item keeps its slot as a
 *      tombstone (set `status: "removed"` in the content file instead).
 *   3. New ids are appended to the end, never inserted.
 *   4. Corrections change an item's fields, never its id.
 *
 * `npm run validate` fails the build if a content id is missing here, and
 * tests/registry.test.ts fails if this array has shrunk or reordered compared
 * with lib/registry-snapshot.json. Run `npm run registry:snapshot` to accept a
 * deliberate append.
 *
 * Empty at launch: no GTA 6 item is in here until it has been verified in game.
 */
export const ITEM_REGISTRY: readonly string[] = Object.freeze([
  // ids are appended below this line, one per line, newest last

  // contentVersion 2 — the 35 official 100% requirements, compiled from three
  // independent published checklists that agree on every quantity.
  "r-story",
  "r-optional-tasks",
  "r-gang-operations",
  "r-bank-jobs",
  "r-payday-loan-jobs",
  "r-smash-n-grabs",
  "r-stick-ups",
  "r-narcotics-fenced",
  "r-jewelry-fenced",
  "r-marked-bills-fenced",
  "r-vaults",
  "r-vehicles-fenced",
  "r-kenton-sets",
  "r-card-sets",
  "r-waink-scans",
  "r-underwater-discoveries",
  "r-magazines",
  "r-meditation-spots",
  "r-cocaine-flamingos",
  "r-playlists",
  "r-styles",
  "r-unique-races",
  "r-race-gold-medals",
  "r-shooting-range-golds",
  "r-video-games",
  "r-pool-opponents",
  "r-mini-golf",
  "r-basketball-hoops",
  "r-drone-time-trials",
  "r-stunts",
  "r-challenges",
  "r-brets-target-decks",
  "r-base-vehicles-scanned",
  "r-standard-weapons",
  "r-animals-studied",

  // contentVersion 3 - all 55 trophies, cross-checked across three lists.
  "t-vice-got-a-price",
  "t-a-long-road",
  "t-cunning-stunts",
  "t-the-shootist",
  "t-strangers-and-freaks",
  "t-dont-touch-my-deck",
  "t-you-wainker",
  "t-maximum-withdrawal",
  "t-master-of-none",
  "t-earn-cash-not-kudos",
  "t-top-fun",
  "t-baited-my-tackle",
  "t-stick-fiddler",
  "t-positive-mental-attitude",
  "t-one-last-thing",
  "t-hot-together",
  "t-retail-therapy",
  "t-whip-it-good",
  "t-gunslinger",
  "t-sneakthief",
  "t-a-classic-blitz-play",
  "t-the-goodtime-state",
  "t-pest-control",
  "t-dime-on-the-dollar",
  "t-treat-yo-self",
  "t-little-boxes",
  "t-on-the-spot",
  "t-just-like-paradise",
  "t-paradise-lost",
  "t-tits-ass-drug-money",
  "t-vice-city-baby",
  "t-top-of-the-world-ma",
  "t-you-gotta-know-when-to-get-off",
  "t-trust",
  "t-break-the-bank",
  "t-family-matters",
  "t-dwnfall",
  "t-hi-jacked",
  "t-snow-storm",
  "t-road-to-rehabilitation",
  "t-this-was-no-boat-accident",
  "t-the-lone-rider",
  "t-supply-and-demand",
  "t-spin-on-this",
  "t-fair-game",
  "t-catch-me-if-you-can",
  "t-challenging-tank",
  "t-in-the-beginning",
  "t-capital-offense",
  "t-lets-go-bowling",
  "t-personal-best",
  "t-actions-speak-louder",
  "t-bad-luck-i-guess",
  "t-the-truth-is-out-there",
  "t-ten-pin",

  // contentVersion 4 - story missions across five chapters.
  "m-prologue",
  "m-gone-fishing",
  "m-gear-up",
  "m-just-a-scratch",
  "m-lab-fees",
  "m-unwanted-attention",
  "m-pipework",
  "m-hey-arnold",
  "m-island-dreams",
  "m-feng-shui",
  "m-coming-home",
  "m-buck-me",
  "m-clean-up-after-donnie",
  "m-down-to-earth",
  "m-clear-skies",
  "m-day-release",
  "m-swamped",
  "m-don-gone",
  "m-recalibration",
  "m-tourist-trap",
  "m-home-sweet-home",
  "m-discharge-time",
  "m-whats-in-the-bag",
  "m-ambulance-chaser",
  "m-just-moved-in",
  "m-girls-trip",
  "m-moses",
  "m-daily-driver",
  "m-slam-dunk",
  "m-breakfast-run",
  "m-coffee-break",
  "m-afternoon-delight",
  "m-checking-out",
  "m-welcome-to-vice-city",
  "m-dealers-choice",
  "m-meet-the-heders",
  "m-dubious-provenance",
  "m-mami-knows-best",
  "m-south-leonida-real-estate",
  "m-tyrone",
  "m-here-kitty-kitty",
  "m-car-service",
  "m-top-billing",
  "m-boobie-time",
  "m-first-impressions",
  "m-caught-slipping",
  "m-crosstown-traffic",
  "m-credit-check",
  "m-steal-the-zorrusso-for-randy",
  "m-sinfrontera-national-bank",
  "m-security-expert",
  "m-ride-or-die",
  "m-company-property",
  "m-the-missing-link",
  "m-safe-word",
  "m-cooties",
  "m-bricked-up",
  "m-hidden-charges",
  "m-the-cartel-heist",
  "m-kitty-litter-labs",
  "m-encrypted-hard-drive",
  "m-yasmanis-jewelry-jobs",
  "m-meet-karim",
  "m-ocean-beach",
  "m-another-life",
  "m-company-cars",
  "m-lawyer-up",
  "m-party-hard",
  "m-heavy-lifting",
  "m-photo-shoot",
  "m-making-gainz",
  "m-watch-it",
  "m-cash-injections",
  "m-amateur-hour",
  "m-dirty-work",
  "m-too-much-baggage",
  "m-adventures-in-babysitting",
  "m-fresh-evidence",
  "m-power-play",
  "m-childs-play",
  "m-headliners",
  "m-close-surveillance",
  "m-delivery-method",
  "m-team-building",
  "m-fully-catered",
  "m-vcia-takedown",
  "m-sunset",
  "m-starting-from-zero",
  "m-pool-day",
  "m-its-a-date",
  "m-blood-sweat-and-gear",
  "m-tie-up-loose-ends",
  "m-bird-in-the-hand",
  "m-taking-liberties",
  "m-vc-baby",
  "m-doggie-bag",
  "m-operation-savage-glory",
  "m-protective-custody",
  "m-the-end-of-the-road",
  "m-honest-abe",
  "m-unfinished-business",

  // contentVersion 6 - Strangers & Freaks strands.
  "a-sf-kirk",
  "a-sf-kyle",
  "a-sf-yago",
  "a-sf-pilot-pete",
  "a-sf-billy",
  "a-sf-andy",
  "a-sf-tyrone",
  "a-sf-bret-vogel",
  "a-sf-randy",
  "a-sf-yasmani",
  "a-sf-moses",
  "a-sf-eddie-acosta",
  "a-sf-dunk",
  "a-sf-shirley",
  "a-sf-kenton",
  "a-sf-cal",
]);

export type RegistryCheck = {
  ok: boolean;
  errors: string[];
};

export function buildRegistryIndex(
  registry: readonly string[],
): ReadonlyMap<string, number> {
  const index = new Map<string, number>();
  registry.forEach((id, i) => {
    if (!index.has(id)) index.set(id, i);
  });
  return index;
}

const defaultIndex = buildRegistryIndex(ITEM_REGISTRY);

/** Bit index of an id in share links, or -1 if the id was never issued. */
export function registryIndexOf(id: string): number {
  return defaultIndex.get(id) ?? -1;
}

export function idAtRegistryIndex(index: number): string | undefined {
  return ITEM_REGISTRY[index];
}

/** Content ids that were never appended to the registry. */
export function findIdsMissingFromRegistry(
  ids: readonly string[],
  registry: readonly string[] = ITEM_REGISTRY,
): string[] {
  const index = buildRegistryIndex(registry);
  const missing = new Set<string>();
  for (const id of ids) {
    if (!index.has(id)) missing.add(id);
  }
  return [...missing];
}

export function findDuplicateRegistryIds(
  registry: readonly string[] = ITEM_REGISTRY,
): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const id of registry) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  return [...duplicates];
}

/**
 * The registry must always be the snapshot plus zero or more appended ids:
 * same ids, same order, same positions, nothing dropped.
 */
export function checkRegistryAgainstSnapshot(
  registry: readonly string[],
  snapshot: readonly string[],
): RegistryCheck {
  const errors: string[] = [];

  const duplicates = findDuplicateRegistryIds(registry);
  if (duplicates.length > 0) {
    errors.push(`registry contains duplicate ids: ${duplicates.join(", ")}`);
  }

  if (registry.length < snapshot.length) {
    errors.push(
      `registry shrank: ${snapshot.length} ids in the snapshot, ${registry.length} now. ` +
        `Removed items must stay in the registry as tombstones.`,
    );
  }

  const shared = Math.min(registry.length, snapshot.length);
  for (let i = 0; i < shared; i += 1) {
    if (registry[i] !== snapshot[i]) {
      errors.push(
        `registry reordered at index ${i}: snapshot has "${snapshot[i]}", registry has "${registry[i]}". ` +
          `Share links decode by position, so existing positions can never change.`,
      );
    }
  }

  return { ok: errors.length === 0, errors };
}

/**
 * Dev-only: fixture ids are appended after the real registry so that fixture
 * content is trackable locally without ever polluting the append-only list.
 */
export function composeRegistry(
  base: readonly string[],
  extra: readonly string[],
): string[] {
  const index = buildRegistryIndex(base);
  const composed = [...base];
  for (const id of extra) {
    if (!index.has(id) && !composed.includes(id)) composed.push(id);
  }
  return composed;
}
