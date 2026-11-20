# Data model (M1)

Status: **migration written, not yet run.** There is no Supabase project wired
to this repo, so `supabase/migrations/0001_core_schema.sql` has never been
applied or tested. Treat it as a reviewable draft.

## Repo audit: what carries over

M1 says to keep what works. From the pre-Supabase build:

| Component | Keep? | Notes |
| --- | --- | --- |
| Completion engine (`lib/completion.ts`) | Keep | Pure, isomorphic, 40+ tests. Sums effective totals, never averages, never invents weights. Needs extending for `distinct_entities`. |
| Requirements engine (`lib/requirements.ts`) | Keep | Already does boolean / count / currency, derived `r-story`, "N of M met", no blended %. Needs `set_completion`, `multi_condition`, `distinct_entities`. |
| Progress storage (`lib/progress.ts`) | Keep, then migrate | localStorage at storageSchema 2. M3 moves it to IndexedDB; the migration entry point already exists and has been used once. |
| Share links (`lib/share.ts`) | Keep | Bitset over the append-only registry, deflate + base64url. Old links must keep decoding — there is a test. |
| OG images (`app/api/og`) | Keep | `next/og`, no Edge runtime (deprecated in Next 16). |
| Evidence model (`lib/schema.ts`) | Extend | Has `sources` / `agreement` / `conflicts` / `trophyCorroborated`. The status vocabulary changes — see below. |
| Indexing thresholds (`lib/indexable.ts`) | Keep | Per-page original-content rules for missions and requirements already match M5. |
| Content JSON + validator | Becomes import input | `npm run validate` keeps working as a pre-import check. |
| Fixtures + `fixture: true` build gate | Keep | Satisfies rule 3 already: production build fails if any fixture record is present. |

## Breaking change: the verification vocabulary

The current four statuses become seven, and the spelling changes from kebab to
snake case:

| Now | M1 |
| --- | --- |
| `confirmed-in-game` | `gameplay_verified` |
| `officially-confirmed` | `official_confirmed` |
| — | `corroborated_secondary` |
| — | `reported` |
| `community-reported` | `community_reported` |
| `unverified` | `unverified` |
| — | `disputed` |

This touches every content file, the Zod schemas, the badges and the indexing
rules. It is deliberately **not** done yet: doing it before the v3 dataset
lands would mean guessing how that dataset spells things, and the mapping has
to be applied to the data and the code in one step.

Existence and location are verified **separately**: `entities.verification_status`
covers whether the thing exists, `locations.verification_status` covers whether
we know where it is.

## Three completion numbers, never combined

`completion_requirements.scope` keeps them apart:

- `official_100` — the 35 requirements, reported as "N of 35 met".
- `atlas` — checked items out of trackable items.
- `trophy` — out of 55.

`weight_percent` exists only to be displayed as "reported (1 source)". Nothing
multiplies it out. There is no column anywhere for a blended percentage,
because the game's own weighting is not known.

## Distinct counting

`method = 'distinct_entities'` with `eligible_filter` is how "the same vehicle
scanned five times counts once" is enforced: progress is keyed on
`(user_id, entity_id)`, so counting distinct rows is the natural operation.
The catalogue can still report 277/277 while the requirement caps at 100%.

## Coordinates

Atlas coordinates are **not** geographic. `locations.x` and `locations.y` are
normalised 0–1 over the base image under a named transform
(`coordinate_system`, default `atlas_map_v1`). Changing the base artwork means
a new transform version, never a silent re-interpretation of existing numbers.

Public visibility follows accuracy: `exact` and `high` render as pins,
`approximate` as a shaded area, `unknown` and `disputed` are not returned to
the public at all — enforced in the row-level security policy, not just in the
UI.

## Row-level security

- Public read is restricted to `editorial_status = 'published'`.
- A location is readable publicly only through a published entity *and* only
  when its accuracy permits it.
- Users read and write only their own progress, events, filters and profile.
- Submissions can be inserted without an account, but read back only by their
  author or an editor.
- `is_editor()` is `security definer` so the policy can check the role without
  the caller needing read access to `user_profiles`.

## Append-only guarantees

- `entities` are never deleted. `is_removed` marks a tombstone.
- `user_progress_events` is append-only and drives sync merges.
- `content_revisions` records every changed field from every import.
- The id registry stays append-only; share-link bit positions depend on it.
