# Content

All published data lives in `/content` as JSON. It is parsed and validated by
`lib/schema.ts` (Zod) and normalised by `lib/content-core.ts`. The build fails
on invalid content, so a bad file cannot reach production.

## Files

| File | Holds |
| --- | --- |
| `manifest.json` | `contentVersion` and `updatedAt` |
| `missions.json` | Story chapters and their missions |
| `collectibles.json` | Collectible categories |
| `activities.json` | Side activities and Strangers & Freaks strands |
| `catalogue.json` | Discovery domains: vehicles, animals, weapons, equipment |
| `requirements.json` | The 35 official 100% requirements |
| `trophies.json` | All 55 trophies |
| `regions.json` | Schematic region outlines for the atlas |
| `sources.json` | Every source cited anywhere |
| `changelog.json` | One entry per content version |
| `sizes.json` | Install sizes per platform |

Every one of these must be listed in **three** places, or it is silently
skipped:

- `lib/content.ts` — what the site serves
- `scripts/validate-content.ts` — what the build gate checks
- `tests/helpers.ts` — what the tests read

A test asserts that the set of `content/*.json` files matches what
`productionContent()` loads, because this went wrong once: `catalogue.json`
and `regions.json` were missing from the validator, so neither was
schema-checked and the catalogue's `trackedVia` references were never
cross-checked at build time.

## Groups and items

Chapters, collectible categories, activity categories and catalogue domains
are all **groups**, so one completion engine covers the whole site.

```jsonc
{
  "id": "cocaine-flamingos",        // slug, permanent
  "name": "Cocaine Flamingos",
  "requiredFor100": true,            // group default
  "total": 50,                       // how many exist, or null
  "totalConfirmed": false,           // is that total corroborated?
  "blurb": "Our own words.",
  "trackedVia": "r-flamingos",       // the 100% requirement it counts toward
  "breakdown": [                     // sub-counts, where a source breaks them out
    { "name": "Beach", "total": 12, "note": "Single-sourced." }
  ],
  "evidence": { "sources": ["..."], "agreement": 3, "conflicts": [] },
  "items": []
}
```

### `requiredFor100` is three-valued

`true` counts toward 100%, `false` is optional, and **`null` means not known
yet**. Absent on an item means inherit the group.

`null` is never treated as `false`. It is excluded from the percentage and
flagged, which makes the whole result provisional. This is why
`resolveRequiredFor100` cannot use `??` — that would swallow `null` and
quietly turn "we do not know" into "we checked, and no".

### `totalConfirmed` and the Atlas denominator

Atlas completion is **checked items out of trackable items**. A category with
a published total but no entries anyone can tick must have
`totalConfirmed: false`, or its total enters the denominator and caps the
progress bar forever at a percentage nobody can ever move.

This is how the catalogue works today: 277 vehicles are published as a number,
but no individual vehicle is listed, so none of them count toward the bar.

## Adding content

```bash
npm run add -- path/to/file.tsv          # bulk add, with --dry-run
npm run validate                          # the build gate
npm run editorial                          # what needs work
npm run audit                              # release checks
```

`npm run editorial` is the one to read before publishing. It reports duplicate
names, evidence standing per entity class, which pages are blocked from
indexing and why, and groups carrying items with no writing of our own.

### The item registry

`lib/item-registry.ts` is **append-only**. Share links encode each checked id
as a bit position in it, so:

- Appending an id is safe.
- Reordering or removing one corrupts every share link already created.

`lib/registry-snapshot.json` is the committed record of what shipped.
`npm run validate` compares the current registry against it and fails on any
change that is not a pure append. `npm run registry:snapshot` updates it
deliberately, after an append.

Requirement ids go in the registry too: they are checked and counted the same
way items are, and are encoded into share links.

## Content versions

`contentVersion` increments whenever published data changes, with a matching
`changelog.json` entry in the visitor's language, not ours.

It **never** touches saved progress — that is what `storageSchema` is for.
Three versions are kept strictly apart:

| Version | Changes when | Affects progress? |
| --- | --- | --- |
| `storageSchema` | The saved object's shape changes | Migrated |
| `contentVersion` | Published data changes | Never |
| Item ids | Never | — |

## Spoilers

An item with `spoiler: true` has its name replaced by a placeholder —
"Chapter 5 · Mission 3" — until the visitor reveals it, by checking it off or
turning spoiler-free mode off. One definition of this lives in
`lib/item-label.ts` so the checklist, the search and the "what's new" panel
can never disagree about whether a name is currently hidden.

Only mark as a spoiler what published guides themselves redact, plus whole
chapters that are inherently late-game. Marking everything would empty the
server-rendered HTML and cost the pages their indexing.

Walkthrough steps carry their own `spoiler` flag, because a mission's first
step is usually safe to read where a later one is not.
