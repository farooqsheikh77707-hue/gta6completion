# GTA 6 Completion Tracker

A no-account 100% completion tracker. Progress lives in the browser; there is
no database and no sign-in.

The build spec is the source of truth for scope and rules. This file only
covers how to run and feed the thing.

## Running it

```bash
npm install
npm run dev                      # real content (empty until items are verified)
```

To see a populated UI before real data exists, load the dev fixtures:

```powershell
$env:USE_FIXTURES='1'; npm run dev     # PowerShell
```

```bash
USE_FIXTURES=1 npm run dev             # bash
```

Fixtures are read from disk, so editing `/fixtures/*.json` shows up on reload.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run validate` | The content build gate (see below). Runs automatically before `build` |
| `npm run build` | Production build. Fails if `validate` fails |
| `npm test` | Unit tests |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run registry:snapshot` | Accept a deliberate append to the item registry |
| `npm run indexnow` | Tell Bing (IndexNow) about every page in the live sitemap. Also runs by itself after each production deploy |

## Adding content

The fast path is a tab-separated file, one line per item — which is what you
can realistically type while playing:

```bash
npm run add -- drafts/day1.tsv --dry-run    # preview
npm run add -- drafts/day1.tsv --summary "Chapter 1 confirmed in game"
npm run registry:snapshot
npm run validate
```

`npm run add` creates any new groups, assigns permanent ids, appends them to
the registry in order, bumps `contentVersion`, sets `updatedAt` and writes a
changelog entry. Re-running the same file is safe: items whose name already
exists in that group are skipped, not duplicated.

Required columns: `kind` (mission/collectible/activity), `group`, `name`,
`verification`. Optional: `groupName`, `groupRequired`, `required`, `target`,
`hint`, `notes`, `region`, `character`, `spoiler`. Run `npm run add` with no
file for the full list.

### Quantity requirements

A requirement counted in units rather than ticked once — "scan 200 vehicles" —
gets a `target`:

```
kind	group	name	verification	target
activity	scans	Scan vehicles	confirmed-in-game	200
```

The row then shows a counter and how many are left. It counts toward the
percentage **only at the full target**, the same way a game's own completion
counter treats it: 199 of 200 is not complete.

`checked` stays the single source of truth for completion and `counts` holds
the partial progress, so the completion engine and share links never need to
know quantities exist. Share links carry done/not-done, so a half-finished
count arrives at the other end as not done.

It never fills anything in for you. `verifiedAt`/`verifiedIn` are set only for
`confirmed-in-game` and `officially-confirmed` rows, a new group's
`requiredFor100` is `null` (unknown) unless you say otherwise, and `total` /
`totalConfirmed` stay unset until you know them.

To do it by hand instead: edit the JSON, append each new id to the **end** of
`ITEM_REGISTRY`, run `npm run registry:snapshot`, bump the manifest, add a
changelog entry, then `npm run validate`.

### What to publish

Only publish what you have actually verified, and set `verification.status`
honestly — anything below confirmed shows a tag to the reader, which is the
whole trust proposition. Never copy another site's list: facts like a mission
name are fine, their write-ups are not.

### The rules that the build enforces

`npm run validate` fails the build on any of these:

- a dev fixture item (`fixture: true`) in `/content`
- a file that does not match its Zod schema in `lib/schema.ts`, including an
  unexpected key, so a typo cannot pass silently
- duplicate ids, a confirmed total smaller than the number of entered items,
  `addedIn`/`verifiedIn` ahead of `contentVersion`, a dangling prerequisite,
  or a missable warning pointing at an unknown group
- a content id that is not in `ITEM_REGISTRY`
- a registry that has shrunk or reordered against `lib/registry-snapshot.json`

### Ids are permanent

Saved progress and share links are keyed on item ids, and a share link encodes
an item's **position** in `ITEM_REGISTRY`. So:

- never reuse, reorder or delete an id
- to correct an item, change its fields — `name`, `hint`, `requiredFor100`,
  `verification` — never its id
- to retract an item, set `status: "removed"`. It stays in the file and in the
  registry as a tombstone, stops counting, and still shows to anyone who had
  already checked it

## Share links

A share link carries the whole checked set in the URL — nothing is uploaded and
nothing is stored server-side. The checked set becomes a bitset over
`ITEM_REGISTRY` order, deflated and base64url-encoded:

```
/share?v=1&p=<payload>
```

Because bit *i* means "the item at registry position *i*", **the registry must
stay append-only**. Appending ids keeps old links working; reordering or
removing one silently changes what every existing link means.

- Links are capped at 2,000 characters. Past that the UI offers the export file
  instead. In practice a scattered save of ~9,000 items still fits.
- `/share` is read-only, always `noindex`, and lives outside `app/(tracker)/`,
  so the progress provider is never mounted there and it cannot read or write
  the visitor's own progress.
- `generateMetadata` writes the real `og:title` and `og:image` into the HTML,
  because Discord, Reddit and X do not run JavaScript.
- `/api/og` renders the preview card with `ImageResponse` from `next/og`.
- A link that cannot be fully trusted shows "This link is damaged" rather than a
  plausible but wrong percentage.

`tsx scripts/make-share-link.ts [count]` prints a payload built from the dev
fixtures, which is handy for checking `/share` and `/api/og` without a browser.

## Going live in search

The whole site is `noindex` until `SITE_INDEXING=on` is set in the Vercel
production environment. After that, each page still has to earn indexing on its
own (`lib/indexable.ts`): 10+ active items that are confirmed **and** carry an
original hint or note, or a small category that is fully documented. A confirmed
total on its own is never enough.

The catalogue domains — vehicles, animals, weapons — are judged differently,
because they have no per-item work to judge: no source publishes a verified
list of all 277 vehicles, so we publish none. They qualify on a headline total
that three published sources agree on, our own account of how many the 100%
requirement needs, and a breakdown of at least three parts. A domain whose
total is single-sourced never qualifies.

Pages that do not qualify get a `noindex` meta tag and are left out of the
sitemap, but are never blocked in `robots.txt` — a blocked page is one whose
`noindex` Google cannot read.

`/sitemap.xml` lists everything indexable. The same URLs are also split by
entity type at `/sitemaps/<type>.xml`, which is what makes Search Console's
coverage report readable per section; `robots.txt` advertises all of them, and
the overlap is allowed by the sitemap protocol. Both are generated from one
table in `lib/sitemap-entries.ts`, so they cannot drift apart.

## Layout

```
app/
  (tracker)/    the checklist routes; a route group, so URLs are unchanged.
                Its layout owns the progress provider.
  share/        read-only view of a shared link; dynamic, no provider
  api/og/       preview image for a share link
  sitemaps/     one XML sitemap per entity type
components/   UI; the client components are the tracker, provider and panels
lib/
  schema.ts         Zod schemas for content, progress and export files
  item-registry.ts  append-only id list; share-link positions
  content-core.ts   validation + normalisation (no platform imports)
  content.ts        server-side content access (static imports; fs for fixtures)
  completion.ts     the completion engine
  progress.ts       localStorage load/save/migrate/export
  progress-import.ts  Zod import validation, loaded on demand
  share.ts          share-link encode/decode, loaded on demand
  indexable.ts      the indexing threshold
  sitemap-entries.ts  the URL table behind both sitemap forms
  search-core.ts    ranking, trigram fuzzy matching, filters (no platform)
  search-index.ts   builds the search index from the content bundle
content/      published data
fixtures/     dev-only placeholder data, never shipped
tests/        unit tests
```

Both heavy dependencies are kept off the critical path and loaded only when
actually used: Zod when someone imports a backup file (30.6 KB gzip), and pako
when someone builds a share link (8.1 KB gzip).

## Search

`/search` covers everything published: items, the categories that hold them,
the 35 official requirements and all 55 trophies. The index is built at build
time into `/search-index.json` (10 KB gzipped) and fetched on the first
keystroke, so no other page pays for it and there is no request per keystroke.

The specification calls for Postgres full-text search with `pg_trgm`. There is
no database wired up yet, so `lib/search-core.ts` implements the same behaviour
locally and deliberately mirrors the SQL side: the same `unaccent` + `lower`
normalisation, the same `pg_trgm` word padding, the same Jaccard similarity and
the same 0.3 threshold. `supabase/migrations/0002_search.sql` holds the
Postgres equivalent, unapplied. `tests/search.test.ts` pins the behaviour both
have to agree on, including `show_trgm` output.

One rule outranks relevance: **search never surfaces a name spoiler mode is
hiding**. A hidden entity is matched on its placeholder alone, so it is
findable as "Chapter 5 · Mission 3" but not by its title, its alternative
names or our notes about it — a hint can give away as much as a title. Spoiler
state is per device, so the database could not apply this rule even if it
existed; the caller always does.

Vehicle class and animal group are specified filters that render as soon as
per-item data fills them. The machinery is in place and tested; no values are
invented to populate it meanwhile.

## Checks

```bash
npm run validate      # content gate; also runs as prebuild
npm test              # 428 unit tests
npm run typecheck
npm run lint
npm run editorial     # what needs work, and what is blocking indexing
npm run data-quality  # regenerates docs/data-quality-report.md (--check to fail)
npm run audit         # 24 release checks

SITE_INDEXING=on npm run build
npm run audit:html    # accessibility and SEO over the built HTML
npm start & npm run probe:api   # 29 API checks
```

What none of these cover: a real browser. No device, screen reader, contrast
or Lighthouse testing has been done. See [docs/quality.md](docs/quality.md),
which lists every gate honestly, including the ones not met.

## Documentation

[docs/](docs/) covers the content files, the evidence model, the three
completion systems, the atlas coordinate system, the API, progress storage and
share links, the database schema with its security review, and deploy with
backup and restore.

## Unofficial

Unofficial fan-made tool. Not affiliated with or endorsed by Rockstar Games or
Take-Two Interactive. No official artwork, logos or screenshots, and no leaked
or datamined content.
