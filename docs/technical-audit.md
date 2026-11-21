# Technical audit

Audited 21 November 2026, at content version 7, commit `fbf9e21`. Covers the
inspection list in spec 2.3.

Method: the repository was read, the full test suite and every check script
were run, a production build was made with `SITE_INDEXING=on`, and the built
output was served and probed over HTTP. Results below are measured, not
estimated. Nothing has been tested in a real browser — see
[quality.md](quality.md).

## Stack

| | |
| --- | --- |
| Framework | Next.js 16.4.6, App Router, Turbopack |
| React | 19.3.1 |
| Validation | Zod 4.6.7, loaded on demand only |
| Compression | pako 3.0.3, loaded on demand only |
| Runtime deps | 6 total: next, react, react-dom, zod, pako, server-only |
| Database | **None.** JSON in `/content`, validated at build time |

No UI library, no CSS framework runtime, no analytics SDK.

## Routes

30 route files, building to 38 routes. 24 are prerendered static HTML.

**Pages:** `/`, `/gta-6-100-percent-completion`, `/missions`,
`/collectibles`, `/collectibles/[category]` (9), `/catalogue`,
`/catalogue/[category]` (4), `/activities`, `/trophies`, `/map`, `/search`,
`/how-it-works`, `/share`

**API:** `/api` plus entities, entities/[id], categories, map/markers,
map/regions, completion/requirements, completion/summary, sources/[id],
search. Five progress/submission endpoints answer 501 with a reason.

**Metadata:** `/sitemap.xml`, `/sitemaps/[section]` (7), `/robots.txt`,
`/search-index.json`, `/icon.svg`, `/api/og`

`/search` and `/share` are dynamic because they read query parameters;
`/api/og` is dynamic by nature. Everything else that can be static, is.

### Phase 1 gaps in routing

- **No per-requirement pages.** Spec 10B.2 wants one per official
  requirement; 35 requirements exist and none has a page. The 9 collectible
  category pages are the nearest thing and are a different set.
- **No "Stuck at 99%?" checker** (10B.4).
- **No two-numbers explainer** (10B.5).
- **No mission detail pages.** `/missions` is one page with chapter sections.
- **No missables pages** (spec 10, 10.1).

## Data layer

**This is the main architectural gap for Phase 1.** The phase requires all
data access to go through one server data layer so Phase 2 can switch the
source to Supabase in one place.

Current shape is close but not there:

- `lib/content.ts` is the only module that reads content, and pages import
  accessors from it rather than touching JSON. That part is already right.
- But it is a thin accessor over statically imported JSON, not a data layer:
  the return types *are* the file shapes, so a Supabase swap would change
  every call site's types.
- `lib/content-core.ts` holds platform-free parsing and normalisation, which
  is the right seam to build on.

Phase 1 should introduce `lib/data/` as the single boundary, with its own
return types, and leave `content.ts` as one implementation behind it.

## Progress and storage

| | |
| --- | --- |
| Primary | IndexedDB, database `gta6-tracker` v1 |
| Fallback | localStorage |
| Key | `gta6-progress` |
| Backups | `gta6-progress-backup`, `gta6-progress-replaced` |
| Schema version | `storageSchema: 2` (1 → 2 added `counts`) |

Migration from localStorage to IndexedDB is non-destructive: the localStorage
copy is left in place. Every read and write is wrapped, because a storage
accessor can throw rather than return null, and the UI shows a banner when
saves will not stick.

`checked` is the authoritative done-set and includes quantity items that have
reached their target. `counts` is display-and-resume only. Unknown ids are
always preserved, so a content update can never change whether an existing id
is checked.

### Phase 1 gap: no `playthrough_id`

Progress is a single flat record. Spec 12.3 requires `playthrough_id` in the
progress model, IndexedDB, exports and share links **now**, because
retrofitting it later means a second migration of every user's progress.

This is the highest-risk item in Phase 1: it touches the storage schema, the
export format and the share-link payload at once, and all three have
backward-compatibility requirements.

## Share links

Checked ids are encoded as **bit positions in an append-only registry**,
deflated and base64url encoded. `lib/item-registry.ts` holds the order;
`lib/registry-snapshot.json` is the committed record of what shipped.

207 registry ids: 117 active item ids plus 35 requirement ids and removed
tombstones. Requirement ids are in the registry because they are checked and
counted exactly as items are.

`npm run validate` fails on any registry change that is not a pure append.
`scripts/audit.ts` verifies that a link built against the empty registry
still decodes, that a round trip is lossless, and that today's link still
decodes after 50 further appends.

**Verified:** appending is safe. Reordering or removing would corrupt every
link already shared, and the snapshot check is what prevents it.

## Tests and checks

All executed on 21 November 2026.

| Check | Result |
| --- | --- |
| `npm test` | **447 passed**, 18 files, 0 failed |
| `npm run typecheck` | Clean |
| `npm run lint` | Clean |
| `npm run validate` | Pass — 30 groups, 117 active items, 35 requirements, 55 trophies, 12 sources, 207 registry ids |
| `scripts/audit.ts` | **24 checks pass**, 2 informational notes |
| `npm run audit:html` | **0 errors, 0 warnings** across 24 prerendered pages |
| `npm run probe:api` | **29 checks pass** against a running build |
| Build, `SITE_INDEXING=on` | 38 routes, no errors |

## Dataset

| File | Contents |
| --- | --- |
| `requirements.json` | 35 requirements, 3 groups, all `weightPercent: null` |
| `missions.json` | 101 entries across 5 chapters (91 core + 10 unclear) |
| `collectibles.json` | 9 categories |
| `activities.json` | 12 categories including 16 S&F strands |
| `catalogue.json` | 4 domains, no item-level records |
| `trophies.json` | 55, 28 hidden |
| `sources.json` | 12 |
| `regions.json` | 9 schematic outlines |

**`content-import/v3/` does not exist.** Phase 1 names it as the data source.
The dataset in `/content` was compiled in this repository and is what the site
serves. See [product-audit.md](product-audit.md).

Evidence standing, from `npm run editorial`:

| | Confirmed | Cross-checked | Single-sourced | No evidence |
| --- | --- | --- | --- | --- |
| Items | 0 | 98 | 19 | 0 |
| Requirements | 0 | 35 | 0 | 0 |
| Trophies | 0 | 55 | 0 | 0 |

Nothing is confirmed in game. That matters for Phase 1: aligning the
verification vocabulary is cheap right now because no record would change
level.

## SEO and indexation

Per-page quality gates in `lib/indexable.ts`, enforced server-side. Currently
indexable: `/`, `/how-it-works`, `/gta-6-100-percent-completion`,
`/missions`, `/activities`, `/trophies`, `/catalogue` and 3 catalogue
domains. Noindex: all 9 collectible category pages, `/catalogue/equipment`,
`/search`, `/share`.

`/sitemap.xml` lists only indexable pages. Per-type sitemaps at
`/sitemaps/<type>.xml` come from the same table, so they cannot drift.
`robots.txt` blocks nothing — a blocked page is one whose noindex Google
cannot read.

OG images are generated per share link at `/api/og`.

## Known defects

None open. Five were found and fixed during this session's work:

1. `findFixtureItemIds` did not walk `catalogue.json`, so a fixture item there
   could have shipped to production.
2. `scripts/validate-content.ts` did not read `catalogue.json` or
   `regions.json`, so neither was schema-checked and the catalogue's
   `trackedVia` references were never cross-checked at build time.
3. `TrackedGroup` items carried every location including `unknown` and
   `disputed`, and those groups are passed to client components, so they were
   being serialised into page HTML. Nothing leaked only because no locations
   are published.
4. A privilege-escalation path in `supabase/migrations/0001_core_schema.sql`:
   users could set their own `role` to `admin`, and `is_editor()` reads that
   column.
5. RLS was not enabled on `content_revisions`, `verification_history` or
   `evidence_claims`.

## Risks

| Risk | Severity | Note |
| --- | --- | --- |
| `playthrough_id` migration | **High** | Touches storage, exports and share links together |
| No browser testing, ever | **High** | IndexedDB, touch targets, screen readers, contrast all unverified |
| Repo access | **High** | GitHub returns 404 unauthenticated and cloud agents get `repo_access_denied`, so deployment cannot be verified from here |
| "Independent sources" overclaim | Medium | Shipped UI asserts independence that was never established. See product-audit.md |
| Registry corruption | Medium | Unrecoverable for links made during a bad deploy. Snapshot check prevents it |
| Single maintainer, manual data | Medium | Every figure is hand-compiled |
