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

## Adding content

1. Add items to `content/missions.json`, `content/collectibles.json` or
   `content/activities.json`. Only publish what you have actually verified —
   set `verification.status` honestly, because anything below confirmed shows
   a tag to the reader.
2. Append every new id to `ITEM_REGISTRY` in `lib/item-registry.ts`, at the
   end. Then run `npm run registry:snapshot`.
3. Bump `contentVersion` in `content/manifest.json`, set `updatedAt`, and add
   a `content/changelog.json` entry. New items' `addedIn` refers to that
   version.
4. Run `npm run validate`, then deploy.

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

## Going live in search

The whole site is `noindex` until `SITE_INDEXING=on` is set in the Vercel
production environment. After that, each page still has to earn indexing on its
own (`lib/indexable.ts`): 10+ active items that are confirmed **and** carry an
original hint or note, or a small category that is fully documented. A confirmed
total on its own is never enough.

Pages that do not qualify get a `noindex` meta tag and are left out of the
sitemap, but are never blocked in `robots.txt` — a blocked page is one whose
`noindex` Google cannot read.

## Layout

```
app/          routes; every page here is statically generated
components/   UI; the client components are the tracker, provider and panels
lib/
  schema.ts         Zod schemas for content, progress and export files
  item-registry.ts  append-only id list; share-link positions
  content-core.ts   validation + normalisation (no platform imports)
  content.ts        server-side content access (static imports; fs for fixtures)
  completion.ts     the completion engine
  progress.ts       localStorage load/save/migrate/export
  progress-import.ts  Zod import validation, loaded on demand
  indexable.ts      the indexing threshold
content/      published data
fixtures/     dev-only placeholder data, never shipped
tests/        unit tests
```

## Unofficial

Unofficial fan-made tool. Not affiliated with or endorsed by Rockstar Games or
Take-Two Interactive. No official artwork, logos or screenshots, and no leaked
or datamined content.
