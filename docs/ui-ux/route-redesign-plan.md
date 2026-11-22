# Route-by-route redesign plan

Companion to [current-state-audit.md](current-state-audit.md), written against
commit `6733284` as the plan the brief asks for *before* destructive changes.

**Progress: M1 and M2 are done.** M1 delivered the tokens, the headings
webfont and the container system; M2 delivered the navigation hierarchy, the
merged sticky header, the global search palette and the footer. What each
milestone actually verified is in [qa-results.md](qa-results.md). The tables
below are the plan as written and are not rewritten as work lands, so the
"Action" column still describes the intent rather than the state.

## State of play — 22 November 2026

Where each milestone actually stands, including the ones that are blocked and
why. Verification detail per milestone is in [qa-results.md](qa-results.md).

| | Milestone | State |
| --- | --- | --- |
| M0 | Audit | **Done.** Three documents, four decisions taken at the review gate |
| M1 | Layout system, palette, webfont | **Done.** Tokens live, Space Grotesk headings self-hosted, three container widths |
| M2 | Header, navigation, search | **Done.** Six sections, merged sticky header, Ctrl+K palette, footer links, skip link |
| M3 | Homepage | **Done.** Hero, three systems kept apart, database grid, map preview |
| M4 | Database category and detail templates | **Partly done.** Widths applied and the canvas guarded. The *image-led* grid treatment is **not built, deliberately** — see below |
| M5 | Tracker, missions, collectibles | **Partly done.** All on the content canvas. No structural rework; the existing components were already sound |
| M6 | Map controls and mobile map | **Blocked.** See below |
| M7 | Trophies, guides, player dashboard | **Not started** |
| M8 | Mobile, a11y, performance, regression | **Partly done.** Perf measured and one fix landed; a11y baseline holds; **viewport and screenshot work is blocked** |

### Why M4's grid treatment is not built

The brief's §7 asks for image-led grids with manufacturer and detail pages for
vehicles, portrait cards for characters, comparison cards for weapons. The
dataset holds **totals and zero individual records** for all of those, because
no source publishes verified per-item lists. Building the grid means inventing
277 vehicles, which the brief forbids two sections earlier.

What exists instead: the category template is applied to the sections that
have real records, and the homepage says out loud that vehicles, animals and
weapons become browsable sections the week real records exist. That is the
honest version of this milestone, and it is a content problem rather than a
design one.

### Why M6 is blocked

Two hard dependencies, neither of which is a coding task:

1. **Original map artwork** has to be commissioned and approved. Rockstar's
   map is theirs. This was flagged as an owner decision at the start and has
   not been made.
2. **There are no coordinates.** `getPublicMarkers()` returns zero, because no
   location has been positioned from footage we have read. Converting a
   partial in-game map screenshot to the normalised `atlas_map_v1` system
   needs a full-map reference, and eyeballing a position would be inventing
   data.

Building a filter sidebar, a legend and a mobile bottom sheet for an empty map
would be elaborate furniture around nothing. The map page is on the wide
canvas and states its coverage honestly; the rest waits on the two items
above.

### What M8 still needs

- **A browser.** No viewport inspection at 360/390/768/1024/1440px has
  happened, and the brief's nine before/after screenshots do not exist. This
  needs a browser tool enabled for the agent, or captures from a local
  `npm run dev`.
- **Code-splitting the search palette** so its dialog loads on first use
  rather than on every page. Identified and measured, not attempted.
- **A Lighthouse or CLS measurement**, which is now possible because the site
  is deployed.

## Revised milestone order

One change from the brief's order, for the reason in audit §3: the token
system already exists, and a desktop layout does not. So M1 becomes layout
rather than tokens.

| | Brief | Revised | Why |
| --- | --- | --- | --- |
| M1 | Design tokens and shared components | **Layout system** + palette swap + semantic tokens | Tokens are a value change, not a build. Nothing wide can be designed until containers and breakpoints exist |
| M2 | Unify header, nav, search | Unchanged | Header is already unified; the work is hierarchy, global search, Ctrl+K, active state |
| M3 | Homepage | Unchanged | Needs M1's grid and hero width |
| M4 | Database category + detail templates | Unchanged, **proved on Trophies and Missions** | The only two sections with real records (audit §5) |
| M5 | Tracker, missions, collectibles | Unchanged | |
| M6 | Map controls and mobile map | Unchanged | Gated on map artwork, which needs owner approval |
| M7 | Trophies, guides, player dashboard | Unchanged | |
| M8 | Mobile, a11y, performance, regression | Unchanged | Needs a browser tool or owner screenshots |

## Per-route plan

Legend: **Keep** = no visual change this pass. **Restyle** = tokens and
spacing only. **Rebuild** = layout changes. **Gated** = blocked on a decision
or on data.

### Shell

| Route / component | Action | What changes | Must not break |
| --- | --- | --- | --- |
| `app/layout.tsx` | **Rebuild** (M1) | Replace the single `max-w-3xl` with three container widths: reading ~768px, content ~1100px, wide ~1400px. Per-route opt-in, defaulting to reading width | Theme pre-paint script; the fact that the progress provider is *not* here, so `/share` cannot read saved progress |
| `components/Chrome.tsx` → `GlobalHeader` | **Rebuild** (M2) | 13 flat items become 6 primary (Overview, Map, Tracker, Database, Missions, Guides) with a secondary row. Active state. Sticky on desktop, pending decision 4 | Every nav target must still resolve; no route may lose its entry point |
| New `GlobalSearch` | **New** (M2) | Command palette, Ctrl+K and `/`, grouped results, keyboard nav | The spoiler invariant: hidden entities match placeholder text only, and fuzzy near-misses on hidden names stay blocked |
| `Footer` | **Restyle** + content (M2) | Add section links and a methodology link. Keep all three disclaimer lines verbatim | The Rockstar disclaimer is required text |
| `components/ThemeToggle.tsx` | **Keep** | Light theme gets the new token values | Pre-paint behaviour; no flash |

### Homepage and overview

| Route | Action | What changes | Must not break |
| --- | --- | --- | --- |
| `/` | **Rebuild** (M3) | Cinematic hero at 48–56px, search, three primary actions, the three completion systems as three separate cards, database category grid, map preview, recently-updated, methodology | The three systems must stay visually and semantically separate. All figures stay sourced from the content bundle — no hardcoded stats |
| `/how-it-works` | **Restyle** | Reading width. Typography scale only | It is the methodology page the homepage links to; it is also our own writing, which is what makes pages indexable |
| `/true-completion` | **Restyle** | Reading width | The two-numbers explanation is the reason this page exists |

### Tracker

| Route | Action | What changes | Must not break |
| --- | --- | --- | --- |
| `/gta-6-100-percent-completion` | **Rebuild** (M5) | Progress dashboard, chapter grouping, collapsible requirement sections at content width. Two-column on desktop | Checkbox rows stay ≥44px. Counts, playthrough state and the official-35 framing |
| `/requirements/[slug]` | **Restyle** (M5) | One consistent entity-detail template: facts, evidence, sources, related. Stays at **reading width** | The facts box, the menu path and its "reported by a guide" caveat, which is derived from evidence rather than written per page |
| `/what-next` | **Rebuild** (M7) | Player dashboard: progress, playthrough, next objectives, missable warnings | `plannerLimits()` must keep saying which of the 7 tiers it cannot do and what data each needs. No recommendation from unverified data |
| `/stuck-at-99` | **Restyle** (M5) | Content width, clearer step sequence | It is the highest-intent page on the site; do not make it prettier at the cost of being fast to answer |
| `/missables` | **Restyle** (M5) | Content width, clearer permanent/recoverable/disputed distinction | Three-valued `permanent`, including `null`. A disputed missable must not render as confirmed |
| `/overlay-setup` | **Restyle** | Builder UI only | The overlay **route handler** renders a standalone document with no chrome and zero JS. It must not be moved under a layout |
| `/share` | **Keep** | Tokens only | Sits outside the tracker layout deliberately. Share-link decoding and the registry are untouchable |

### Database

| Route | Action | What changes | Must not break |
| --- | --- | --- | --- |
| `/trophies` | **Rebuild** (M4) | **The reference implementation** for the category template: grade grouping, compact cards, hidden-trophy reveal, per-item and reveal-all, platform labels | Spoiler defaults stay closed. The 55 are never mixed into the official 35 |
| `/missions` | **Rebuild** (M4) | Chapter navigation, mission cards, order, spoiler labels, character links | **Still no per-mission detail pages.** 91 records with 5 fields each do not justify 91 pages, and thin-page generation is forbidden |
| `/catalogue`, `/catalogue/[category]` | **Restyle** (M4) | Category template applied | Catalogue completion is its own system, never merged with the official 35 |
| `/collectibles`, `/collectibles/[category]` | **Restyle** (M4) | Category cards, totals with uncertainty, progress, linked requirements | All 9 stay `noindex` until per-item data exists. Map links only where real coordinates exist |
| `/activities` | **Restyle** (M4) | Category template | |
| Vehicles, Characters, Weapons, Animals, Locations, Businesses, Secrets | **Gated** | Not built this pass. The template built for Trophies is designed to accept them; each appears in the Database nav when it has records | Building them now means inventing records. Audit §5 |

### Map and search

| Route | Action | What changes | Must not break |
| --- | --- | --- | --- |
| `/map` | **Rebuild** (M6) | Wide container, desktop filter sidebar, mobile bottom sheet, location detail panel, legend, favourite/found | **Original artwork only, and it needs owner approval before anything is commissioned or drawn.** Coordinates are `atlas_map_v1` normalised 0–1, not geographic. No pin may be placed without a derived coordinate — eyeballing one is inventing data. Coverage gaps are stated honestly |
| `/search` | **Rebuild** (M2) | Becomes the full-page form of the command palette, grouped by type, with facets including `character` | Every spoiler invariant in `lib/search-core.ts`. No fabricated results |

## Components to create

Per the brief's §8, built in M1–M2 and reused thereafter:

`GlobalHeader`, `MobileNavigation`, `GlobalSearch`, `PageHeader`,
`Breadcrumbs`, `DatabaseCard`, `EntityCard`, `ProgressCard`, `ProgressBar`,
`EvidenceBadge` (wrapping the existing `Badge`, not replacing it),
`SpoilerReveal`, `EmptyState`, `FilterSidebar`, `MobileFilterSheet`,
`DetailPanel`, `SourcePanel`, `RelatedEntities`, `RecentlyUpdated`,
`MapLegend`.

`LoadingState` and `ErrorState` are lower value here than the brief implies:
64 of the pages are prerendered static HTML with no loading state to show.
They are worth building only for the client-side search and map panels.

## Regression surface

The things most likely to break silently, to be checked at every milestone and
not only at M8:

1. **Share links.** The registry snapshot check must pass. A reordering is
   invisible in the UI and corrupts every existing link.
2. **Spoiler leakage.** `toPublicGroups()` exists because `TrackedGroup` once
   carried unknown and disputed locations into client payloads. Any new
   server→client boundary needs it.
3. **The overlay inheriting chrome.** It did once; it was caught by running
   it, not by a test.
4. **The three systems merging.** Easy to do accidentally on a homepage that
   wants one big number.
5. **`noindex` pages becoming indexable** by being added to a sitemap section
   during nav restructuring.
6. **Progress migration.** Schema 3 with a deterministic default playthrough
   id. A UI change must not touch `migrate()`.

## Verification per milestone

Run at the end of each: `npm run typecheck`, `npm run lint`,
`npm run validate`, `npm test`, `npm run data-quality`, a build with
`SITE_INDEXING=on`, and `npm run audit:html`. All must be green before the
next milestone starts, so a regression is attributable to one milestone.

Screenshots at 360 / 390 / 768 / 1024 / 1440px need a browser tool or the
owner; see audit §1.
