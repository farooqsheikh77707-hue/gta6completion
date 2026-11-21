# Current-state UI audit — M0

Written against commit `6733284`, 22 November 2026, content version 8.
This is the mandatory first step of the Leonida Night brief: what exists, what
must be preserved, and the four decisions that need an answer before any
styling work starts.

**Headline: the foundation is better than the brief assumes, and the gap is
different from the one it describes.** The design-token architecture the brief
asks for in M1 already exists. What does not exist is a desktop layout — at
all. The redesign is therefore not a restyle of a wide product; it is building
the wide product on top of a sound mobile one.

---

## 1. Method, and what could not be verified

Verified by reading the repository, by a production build with
`SITE_INDEXING=on`, by the project's own `audit:html` over 64 prerendered
pages, and by computing contrast ratios directly (§6).

Two parts of the brief's step 2 could **not** be done, and neither should be
reported as passing:

| Asked for | Status |
| --- | --- |
| "Inspect current production screenshots and compare with the local build" | **Impossible.** There is no production. `gta6completion.app` serves a registrar parking page over port 80 with 443 closed. There are no production screenshots to compare against. See [../deploy.md](../deploy.md). |
| Viewport inspection at 360 / 390 / 768 / 1024 / 1440px, and before/after screenshots | **Not done.** This session has no browser or screenshot tool. Responsive behaviour below is inferred from the CSS, which is reliable for *structure* and not a substitute for looking. |

The screenshot deliverables in the brief's §13 therefore need either a browser
tool enabled for the agent, or the owner capturing them from a local
`npm run dev`. Flagging it now rather than quietly skipping it at M8.

## 2. What already matches the brief

Worth stating plainly, because it changes the implementation order.

| Brief requirement | Already true |
| --- | --- |
| Dark-first, with an optional light theme | Yes. `data-theme` on `<html>`, dark default, inline pre-paint script so there is no flash |
| "One source of truth for colours… component variants" | Yes. Tailwind 4 `@theme inline` maps utilities onto CSS custom properties in [app/globals.css](../../app/globals.css) |
| One shared header on every route | Yes. `Nav` in [components/Chrome.tsx](../../components/Chrome.tsx), used once in [app/layout.tsx](../../app/layout.tsx). **No duplicate headers exist** |
| Brand identity is its own | Yes. `siteConfig.brand` is already "Completion Atlas"; one string rebrands the site |
| Respect reduced-motion | Yes, globally |
| Visible focus states | Yes, `:focus-visible` globally with an offset |
| Adequate touch targets | Yes. A `.row-tap` class enforces a 44px minimum on checkbox rows |
| Semantic HTML, keyboard nav, SEO preserved | Largely. `audit:html` checks canonicals, noindex/nofollow coherence, form-label association, accessible names and `noopener`, and passes 0/0 over 64 pages |
| No Rockstar artwork | Yes, and the footer carries the disclaimer. The brief's closing instruction is already the project's policy |

So **M1 is mostly a re-palette, not a build.** The token *system* is in place;
the token *values* and the semantic set need extending (§6).

## 3. The blocking finding: there is no desktop layout

Counted across `app/` and `components/`:

| Pattern | Occurrences |
| --- | --- |
| `sm:` | 7 |
| `md:` | **0** |
| `lg:` | **0** |
| `xl:` | **0** |
| `2xl:` | **0** |
| `grid-cols-*` | **1** |

And the canvas is fixed in one place, [app/layout.tsx](../../app/layout.tsx):

```tsx
<main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-10">
```

`max-w-3xl` is 768px. Every page, including the map, is a 768px single column
centred in the viewport. At 1440px roughly half the screen is empty.

This single fact blocks most of the brief's visual direction:

- a cinematic hero with 48–56px headings has no width to be cinematic in;
- a "full-screen map experience with a desktop filter sidebar" cannot fit a
  sidebar beside a 768px column;
- "image-led grids" for vehicles and animals need a grid, and there is one
  `grid-cols-*` in the codebase;
- the brief's own acceptance criteria name 1024px and 1440px, which currently
  render identically to 768px.

**Consequence for the plan:** M1 must deliver a responsive layout system —
container widths, a breakpoint convention, and grid primitives — before the
homepage (M3) can be built. The brief's M1 is "design tokens and shared
components"; tokens are nearly done, so the real M1 content is layout. This
is the one place the audit recommends changing the brief's ordering.

The mobile experience is the part that *is* built, and it is the one the brief
cares most about ("the actual playing experience"). A 768px column with
`px-4`, an `overflow-x-auto` nav and 44px rows is structurally safe at 360px.
That is why the recommendation is to **add** a desktop layer rather than
rework the mobile one.

## 4. Navigation

One shared header, which is the hard part, and it is already right. The
problems are in its content:

- **13 flat items** in a horizontally scrolling `<ul>`: Overview, Search, 100%
  requirements, What next?, Stuck at 99%?, Missions, Missables, Collectibles,
  Catalogue, Activities, Trophies, Map, How it works. On desktop this is a
  cramped single row; on mobile it is a scroller with no affordance showing
  there is more to the right.
- **No global search field and no Ctrl+K.** Search is a nav link to `/search`.
  The brief requires search reachable from every page with a keyboard
  shortcut, so this is new work, not restyling.
- **Deliberately not sticky** — the comment in `Chrome.tsx` says the progress
  header owns the top of the screen. The brief wants a compact sticky desktop
  header, so this is a real conflict to resolve, not an oversight. Sticky is
  achievable if the two headers merge into one at desktop widths.
- **No active state.** Nothing marks the current section.
- **Footer has no links at all** — three lines of disclaimer only.

The brief's proposed hierarchy (6 primary items, with Database and Tracker
secondary rows) is a clear improvement over 13 flat items and should be
adopted — with the data caveat in §5.

## 5. The brief asks for databases the data cannot support

This is the most important conflict in the document, and it cannot be styled
around.

The brief's Database navigation lists ten sections — Vehicles, Characters,
Weapons, Animals, Collectibles, Activities, Locations, Businesses, Secrets,
Trophies — and §7 asks for an "image-led grid, search, filters, manufacturer
and vehicle detail pages", "portrait cards, biography, relationships" for
characters, and "compact comparison cards… verified stats" for weapons.

What the dataset actually holds, at content version 8:

| Section | Reality |
| --- | --- |
| Vehicles | A **total** (200 of 277 required) and a sub-breakdown from one guide. **Zero individual vehicle records.** No name, image, manufacturer or stat for any vehicle |
| Animals | A total (100 of 255). Zero individual records |
| Weapons | A total (50 of 66). Zero individual records |
| Characters | Not a section. Missions carry a `character` field only (which protagonist) |
| Locations / Businesses / Secrets | Not sections; no records |
| Collectibles | 9 category pages, all `noindex`, because per-item data is too thin (8 of 125 flamingos publicly documented) |
| Missions | 91 records with id, name, character, chapter, spoiler, evidence — and deliberately **no detail pages**, because 101 stubs would be the thin-page generation the content spec forbids |
| Trophies | 55 full records. This one is genuinely ready for the treatment §7 describes |

No source publishes verified per-item lists, and the project's standing rule
is that unknown values are `null`, never guessed. Building the vehicle grid
the brief describes would mean inventing 277 records, which is the one thing
the brief's own §6 and §7 also forbid ("Do not invent content or statistics to
fill design placeholders", "No fabricated search results").

**Recommendation.** Build the entity-detail and category templates once, as
the brief asks, and prove them on **Trophies and Missions, which have real
records**. Gate every other section on data existing: a section appears in the
Database nav when it has records, and not before. The honest version of this
brief is a template that is ready for vehicle data the week a guide publishes
it — not ten empty pages now. This also protects SEO, since nine collectible
pages are already `noindex` for exactly this reason.

## 6. Palette: the proposed values, checked

Computed WCAG 2.1 ratios for the brief's palette. It is a well-chosen palette
— most pairs are AAA — with two specific traps.

| Pair | On | Ratio | Verdict |
| --- | --- | --- | --- |
| Primary text `#F5F7FB` | `#0B1020` | 17.65 | AAA |
| Primary text `#F5F7FB` | `#121B2B` | 16.08 | AAA |
| Secondary text `#AAB7CA` | `#0B1020` | 9.32 | AAA |
| Secondary text `#AAB7CA` | `#1B293B` | 7.24 | AAA |
| Teal `#42D6CE` | `#0B1020` | 10.59 | AAA |
| Gold `#F4C66A` | `#0B1020` | 11.84 | AAA |
| Coral `#FF6482` | `#0B1020` | 6.67 | AA |
| Coral `#FF6482` | `#121B2B` | 6.08 | AA |
| Dark `#0B1020` on coral button | `#FF6482` | 6.67 | AA |
| **White on a coral button** | `#FF6482` | **2.84** | **FAIL** |
| **Border `#29394D`** | `#0B1020` | **1.61** | **FAIL for meaningful UI** |

Two rules follow, and they belong in the design system rather than being
rediscovered later:

1. **Coral buttons take dark text, never white.** White on coral is 2.84 and
   fails at every size. Dark on coral is 6.67 and passes.
2. **`#29394D` is a decorative border only.** At 1.61 it cannot be the sole
   indication of a control's boundary — WCAG 1.4.11 wants 3:1 for that. Input
   fields, checkboxes and anything whose edge carries meaning need a second,
   lighter border token. The current design has the same issue, so this is a
   fix, not a regression.

The existing palette for comparison: background `#0a0d12`, surface `#121722`,
accent emerald `#34d399`. The move to navy and coral is a genuine identity
change rather than a tweak, and it is a reasonable one — emerald-on-near-black
reads as a utility tool, which undersells the product.

## 7. Typography: a real conflict to decide

The brief asks for Space Grotesk headings and Inter body. The current stack is
deliberately the opposite, and the reason is written in the code
([app/globals.css](../../app/globals.css)):

```css
/* System stack: no webfont request, so the checklist paints immediately. */
```

There are no font dependencies and no webfont request anywhere. Adopting two
webfonts means two render-blocking resources on a site whose job is to be
usable on a phone, next to a TV, mid-session — and the brief also says
"optimize images and fonts", "avoid layout shifts" and "never sacrifice page
performance for decorative animations".

Both positions are defensible, so this is the owner's call. The audit's
recommendation: **Space Grotesk for headings only, self-hosted, subset to
Latin, `font-display: swap`, with the system stack retained for body text.**
Headings are few and large, which is where a distinctive face earns its cost;
body text in Inter versus the system UI font is a difference almost nobody
notices on the device it will be read on. That buys the identity for roughly
one small font file instead of four.

## 8. Functionality that must be preserved

Inventoried so the redesign can be checked against it. The brief is explicit
that nothing may be removed for simplicity's sake.

- 28 components, 19 route templates, 64 prerendered pages, 611 passing tests.
- **Progress storage:** IndexedDB primary with a localStorage fallback,
  schema-versioned with non-destructive `migrate()`, currently schema 3.
- **Playthroughs:** create, switch, rename, archive, reset.
- **Share links:** bit positions encoded against an append-only item registry.
  A snapshot check fails the build on any non-append change. The registry,
  existing IDs and share-link formats must not move.
- **Export / import**, with an automatic local backup before the two
  destructive actions.
- **Spoiler protection,** including the search invariant that hidden entities
  match on placeholder text only — never on name, alt-names or body text, and
  fuzzy near-misses on hidden names are blocked.
- **Evidence presentation:** `sources[]`, agreement counts, conflicts, claims,
  and `independenceSummary()`, which exists specifically so the UI never says
  "3 independent sources" when independence is not established.
- **The three completion systems are never combined:** official 100% (35),
  Atlas catalogue, trophies (55).
- **Overlay** at `/overlay-setup`, which renders a standalone HTML document
  with no site chrome and zero JS. It must keep inheriting no layout.
- `/share` sits outside the tracker layout on purpose, so a shared link never
  touches a visitor's saved progress.
- Planner (`/what-next`), stuck-at-99 checker, missables, search facets.

## 9. Evidence vocabulary: the brief mixes two sets

The brief's §9 lists "Gameplay verified, Official confirmed, Corroborated
secondary, Reported, Community reported, Unverified, Disputed" and says to use
"the canonical project vocabulary".

Those are two different vocabularies. "Corroborated secondary" and "Reported"
are **database enum** values from [lib/import-map.ts](../../lib/import-map.ts);
the content files and the UI use `confirmed-in-game`,
`officially-confirmed`, `gameplay-verified`, `community-reported`,
`unverified`, `disputed`. One documented, agreement-aware translation sits
between them.

[components/Badge.tsx](../../components/Badge.tsx) already renders a readable
label *and* a plain-language explanation per status, which satisfies the
brief's "make it possible for visitors to understand why a record has its
current status" and its no-colour-alone rule.

**Recommendation: keep the content vocabulary in the UI** and leave the
translation where it is. Switching the UI to enum terms would change what
visitors are told about evidence, which the brief forbids in the same section
("Do not silently change existing data statuses or identifiers during UI
work").

## 10. Decisions needed before M1

Everything above is reversible except these four. They are the review gate.

1. **Typography** — webfonts for headings only (recommended), both, or keep
   the system stack. §7.
2. **Database sections** — gate each on having records (recommended), or build
   the full ten-section navigation now with empty states. §5.
3. **Container width** — the number to widen `max-w-3xl` to. Recommended:
   content pages to ~1100px, database grids and the map to ~1400px, reading
   pages (requirements, how-it-works) staying near 768px because a 1400px line
   of prose is worse, not better. §3.
4. **Sticky header** — merging the site nav and the progress header into one
   sticky desktop bar, against the existing deliberate choice not to. §4.

Palette and the two contrast rules in §6 need no decision; they are the
brief's own values plus the fixes that make them pass.
