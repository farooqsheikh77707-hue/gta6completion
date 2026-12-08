# Quality: what is checked, and what is not

The honest version. Several things the specification asks for cannot be
verified from this repository, and those are named rather than marked done.

## The automated checks

| Command | Covers |
| --- | --- |
| `npm run validate` | Content schemas, cross-file references, the append-only registry. Runs as `prebuild`, so it cannot be skipped |
| `npm test` | 428 unit tests |
| `npm run typecheck` | Types, including the content schemas |
| `npm run lint` | ESLint, including the React hooks rules |
| `npx tsx scripts/audit.ts` | 24 release checks: registry positions, share-link compatibility across appends, completion states, system separation, provenance |
| `npm run editorial` | Duplicates, evidence standing, indexing blockers, undocumented groups |
| `npm run audit:html` | Accessibility and SEO over the built HTML |
| `npm run probe:api` | 29 API checks against a running server |

All pass as of content version 7.

## Release gates

The specification lists ten gates. Status:

| # | Gate | Status |
| --- | --- | --- |
| 1 | Requirements populated and labelled with evidence level | **Met.** 35 requirements, all cross-checked across 3 sources, all labelled |
| 2 | The three completion systems work independently | **Met.** Enforced by `scripts/audit.ts` and asserted by `probe:api` |
| 3 | No placeholder presented as fact | **Met.** Fixture data cannot reach production — the build fails on it, and the gate now covers every item-bearing file |
| 4 | Public map markers meet the location rules | **Met in code, untestable in practice.** Zero locations are published, so the rule is enforced and tested but has never filtered a real marker |
| 5 | Map and entities share canonical ids | **Met.** Markers hold `entityId` and carry no data of their own |
| 6 | Guest progress works without registration; cloud sync, guest import and export/import all tested | **Partly met.** Guest progress, export and import are built and unit-tested. Cloud sync does not exist (M7 skipped). Not tested in a real browser |
| 7 | Search returns accurate results | **Met.** 45 tests including ranking, fuzzy matching and spoiler safety |
| 8 | Spoiler settings work on guides and the map | **Met in code.** Covered for items, trophies, search, walkthrough steps and map markers. Not tested by hand |
| 9 | Mobile map and tracker tested | **Not met.** See below |
| 10 | Indexed pages useful and original; verification visible; privacy and admin permissions tested; sitemaps and canonicals tested | **Mostly met.** `audit:html` is clean on all 24 prerendered pages. Admin permissions cannot be tested — there is no admin and no database |

## What has not been tested, and cannot be from here

**No real browser or device has run this.** Everything above is unit tests
plus static analysis of built output. Specifically untested:

- The IndexedDB adapter against a real IndexedDB, including the
  localStorage fallback path and quota exhaustion
- Touch targets, one-handed reach and the sticky header on a real phone
- Screen reader output. `audit:html` checks that controls have accessible
  names; it cannot tell you whether the result makes sense when read aloud
- Colour contrast. Not checked at all — it needs rendering
- Lighthouse. The 90+ mobile target is unverified

These need a browser. They are the highest-value remaining work, and nothing
in this document substitutes for them.

**Layout shift** is argued rather than measured: the progress header reserves
its space, the provider renders an empty state on the server that matches the
first client paint, and no images are loaded. That should mean no shift, but
"should" is not a measurement.

## JavaScript budget

The original target was under 100 KB, which is not reachable: the framework
baseline alone is about 121 KB gzipped.

Measured by summing the gzipped scripts each prerendered page references:

| Page | Scripts |
| --- | --- |
| Home | 183.8 KB |
| Missions | 184.0 KB |
| `/catalogue/vehicles` | 184.0 KB |

A caveat on those numbers: they come from this repo's own gzip at a different
compression level than a CDN uses, so treat them as comparable to each other
and not as absolute. What is solid is the comparison — the catalogue pages and
the search feature added roughly 0.2 KB to pages that do not use them.

Kept off the critical path and loaded on demand:

- Zod, on importing a backup file (30.6 KB gz)
- pako, on building a share link (8.1 KB gz)
- The search index (10.3 KB gz) and the search UI, on the first keystroke

MapLibre was rejected: ~220 KB gzipped for zero markers and no approved base
artwork. See [map.md](map.md).

## Known limitations

- `/search` is a dynamic route because it reads `?q=`, so it costs a server
  render per visit rather than a static hit
- `altNames` is indexed and tested but empty: no sourced alternative names
  exist, and inventing them would be worse than an empty array
- Vehicle class and animal group filters are wired and tested but have no
  data behind them, so they render nothing
- No walkthroughs are published. The schema, renderer and per-step spoiler
  handling all work and are exercised by fixtures
- Nine of the ten collectible categories are `noindex`: their items carry no
  hint or note of our own. `npm run editorial` lists exactly what each page
  needs

## Dependencies

Five runtime dependencies: `next`, `react`, `react-dom`, `zod`, `pako`, plus
`server-only`. No UI library, no CSS framework runtime, no analytics SDK.
Measurement is script tags and nothing more: Plausible if configured, and
Google Tag Manager injected by `lib/consent.ts`. `@next/third-parties` is
deliberately not installed — its `GoogleTagManager` component renders an async
script element, and that is the one shape this install cannot use, because
Next hoists async scripts above the inline script that denies consent.

`lib/analytics.ts` strips anything that is not a primitive before sending, so
an object carrying item names cannot be transmitted by accident.
