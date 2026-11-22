# UI/UX QA results

Started at M1 rather than M8, so each milestone records what was actually
verified while the work is fresh. The brief lists this as a deliverable; the
point of writing it as we go is that "verified" means something.

## What is verified every milestone

Run at the end of each, all of which must pass before the next starts:

| Check | Covers |
| --- | --- |
| `npm run typecheck` | Types across app, components, lib, tests |
| `npm run lint` | ESLint, including the React hooks rules |
| `npm run validate` | Content schema, registry snapshot, append-only check |
| `npm test` | 629 tests |
| `npm run data-quality` | Dataset consistency report |
| `npm run build` with `SITE_INDEXING=on` | 92 routes prerender |
| `npm run audit:html` | 64 pages: canonicals, noindex/nofollow coherence, form-label association, accessible names, `noopener` |

## M1 — tokens, fonts, layout system

Status: green. All seven checks above.

| Claim | How it was verified |
| --- | --- |
| Every colour meets its WCAG target | Computed with the WCAG 2.1 relative-luminance formula, worst case across `--bg`, `--surface` and `--surface-2`. Three candidate values failed and were changed: `--border-strong` `#566782` (2.56 on elevated), light teal `#0E7C76` (4.46), and white-on-coral (2.84) |
| Space Grotesk is self-hosted, with no runtime Google request | Read the built CSS: the hashed class on `<html>` defines `--font-space-grotesk: "Space Grotesk", "Space Grotesk Fallback"`, `--font-app-display` reads it with the system stack as fallback, and the `h1`–`h6` rule consumes that. Three woff2 files in `.next/static`, ~47 KB |
| No layout shift from the webfont | Inferred, not measured: next/font generated a metric-matched `"Space Grotesk Fallback"`, which is the mechanism that prevents it. Not confirmed with a CLS measurement |
| Adopting `<Container>` changed nothing visually | `reading` is the default and equals the previous `max-w-3xl` (both 48rem). Confirmed `max-w-3xl` appears nowhere outside a comment |

## M2 — navigation, header, global search

Status: green. All seven checks, plus 18 new tests in `tests/nav.test.ts`.

| Claim | How it was verified |
| --- | --- |
| No route lost its entry point | A test asserts every one of the 12 pre-M2 nav targets still appears in the nav model. `/search` is exempted explicitly, with the reason recorded, because it is now the search field itself |
| Two pages gained entry points | Test asserts `/true-completion` and `/overlay-setup` are present. Both were in the sitemap and unreachable from the old nav |
| Active state marks the right section | Read the built HTML: `/missions` renders `aria-current="page"` on Missions |
| A requirement detail page resolves to the tracker | Read the built HTML for `/requirements/drone-time-trials`: it renders the tracker's secondary row (Official 100%, Atlas catalogue, Missables). This exercises the explicit `/requirements` branch in `activeSectionId` end to end, not just in a unit test |
| No database section promises data we lack | Test asserts `/vehicles`, `/characters`, `/weapons`, `/animals`, `/locations`, `/businesses` and `/secrets` appear nowhere in the nav |
| The palette cannot leak a spoiler | By construction: it renders `placeholder` for any result with `spoiler: true`, unconditionally, because it sits outside `ProgressProvider` and cannot read the per-device setting. Not a runtime check — the code has no branch that could show the name |
| Skip-to-content link exists | Read the built HTML; `<main id="main">` is its target |
| Sticky headers do not collide | By construction: the primary row is `--header-h` tall and the three progress headers use `md:top-[var(--header-h)]`. **Not confirmed in a browser** — see below |

### JS payload after M2

Measured from the built output: every `/_next/static/*.js` a page references,
summed, with gzip applied locally.

| Page | Scripts | Uncompressed | Gzipped |
| --- | --- | --- | --- |
| `/how-it-works` (prose only) | 8 | 594 KB | **183 KB** |
| `/missions` | 9 | 622 KB | 192 KB |
| `/trophies` | 9 | 627 KB | 193 KB |

183 KB gzipped on a page that is only prose is worth attention, and **most of
it predates M2**: React 19, the Next runtime, `ProgressProvider` and
`ThemeToggle` were already client-side and already wrapped every tracker
page. The header and palette together are ~14 KB of source, so their
compressed contribution is single-digit KB.

That last sentence is an inference from source size, **not a measured
before/after delta** — no baseline build was taken at the previous commit. If
the number matters for a decision, measure it properly rather than trusting
this paragraph.

Either way it is a real M8 item: a prose page should not need 183 KB of
JavaScript, and the lever is `ProgressProvider`, not the new header.

## M3 — homepage

Status: green. All seven checks.

| Claim | How it was verified |
| --- | --- |
| Every figure comes from the content bundle | Read the built HTML: the three system cards render 35, 117 and 55, which match `npm run validate`'s own report exactly (35 requirements, 117 active items, 55 trophies). Nothing is hardcoded in the page |
| The three systems are not combined | Three separate cards, three separate counts, three separate links, under a heading that says they do not sum. No total appears anywhere on the page |
| The map preview tells the truth about coverage | Read the built HTML: it renders the zero-state, "No locations placed yet", because no coordinate has been derived from footage yet. It would have shown a count had there been one |
| The heading outline has no duplicates | Read the built HTML. One `h1`, then one `h2` per section. An earlier draft duplicated "Recently updated" because `Changelog` already supplies that heading; caught by reading the outline, not by a test |
| The primary call to action is contrast-safe | Read the built HTML: the coral button carries `text-bg`, i.e. dark text, per the design system's first colour rule |
| No JS was added | Every new section is a server component. Homepage JS is 189 KB gzipped across 9 scripts, in line with the other pages and unchanged in kind |

Two deliberate deviations from the brief, both recorded in code comments:

1. **The `h1` is not the brief's hero line.** It reads "The complete GTA 6
   100% completion tracker and world database"; "Explore Leonida. Discover
   everything." is the tagline beneath it. This is the highest-intent page on
   the site and trading its `h1` keyword for a slogan would be a real SEO
   regression, which the brief's own performance-and-SEO section cautions
   against.
2. **There is no hero artwork.** The brief asks for "large cinematic Leonida
   artwork" and we have none we are entitled to use — Rockstar's art is
   theirs, and original artwork needs commissioning and approval. The hero is
   typographic with one restrained radial wash, and is built so an image can
   be dropped behind the text later without the layout changing.

## M4/M5 — per-route widths, and the canvas guard

Status: green. All seven checks, plus six new tests in `tests/layout.test.ts`.

Correcting my own first pass: the checklist pages were briefly on the 1408px
`wide` canvas. A checklist with checkboxes is a scanning task, not a gallery,
and 1088px is already generous — so `wide` is now only the map and search,
where there is grid content to fill it.

`tests/layout.test.ts` guards the canvas, and its early-return check **found
a bug class I had already shipped once**. Getting it precise took three
attempts, all recorded in the test:

| Attempt | Result |
| --- | --- |
| Count every `return (` in the file | False positive on `missables/page.tsx`, which defines a `Stat` helper below the page |
| Match only `^  return (` | **Missed the bug it was written for** — `/share`'s early return sits at four spaces inside an `if` |
| Match `^\s*return (` | False positive on `catalogue/page.tsx`, where a `.map()` callback returns an `<li>` at ten spaces |
| Match `^ {2,4}return (` in the default export's body | Correct |

Verified it is not decorative: removing one `<Container>` from
`app/share/page.tsx` makes it fail.

## Perf: moving prose pages out of the tracker group

Acting on the M2 finding that a prose page needed 183 KB of JavaScript.

`/how-it-works` and `/true-completion` import nothing that touches progress,
yet both loaded the whole `ProgressProvider` because they sat inside the
`(tracker)` route group. They now sit in `app/(static)/`, which has no layout
and so inherits the root layout alone. **URLs are unchanged** — a route group
does not appear in the path.

Measured, before and after:

| Page | Scripts | Gzipped |
| --- | --- | --- |
| `/how-it-works` before | 9 | 183 KB |
| `/how-it-works` after | **7** | **178 KB** |
| `/stuck-at-99` (still in the group, needs progress) | 9 | 186 KB |
| `/missions` | 9 | 192 KB |

**I was wrong about the size of this lever.** I expected `ProgressProvider` to
be most of the weight; it is worth about 5 KB gzipped, or 3%. The bulk is
React, the Next runtime and the root-layout client components — the header and
the search palette — which every page needs by definition.

The move is still worth keeping, but for a behavioural reason rather than a
byte count: `ProgressProvider` performs a storage probe write and opens
IndexedDB to decide whether storage works. On a page with no progress UI that
is pointless work and a pointless database handle. Two fewer scripts is a
bonus.

Getting the rest of that 178 KB down means code-splitting the search palette
so its dialog loads on first use rather than on every page — a real M8 task,
not attempted here.

## Live deployment audit — 22 November 2026

The site **is** live at `gta6completion.vercel.app`; only the custom domain is
unattached. So this is a real audit, not a desk check.

| Checked | Result |
| --- | --- |
| 23 routes, including detail pages, `/api/search`, `/overlay`, `/share` and a deliberate 404 | **All correct.** Every page 200, the 404 returns 404, the API returns well-formed results, `/overlay` is `noindex, nofollow` as intended |
| Internal link integrity | **63 distinct internal links crawled from 8 seed pages; all 200.** No broken links |
| `/share` with no payload | Correctly renders "This link is damaged" rather than erroring |
| Live `/api/search?q=flamingo` | Returns three sane results with `spoiler: false` and correct URLs — the palette's data path works in production |
| M1, M2 and M3 are deployed | Confirmed by content: the new `h1`, the skip link, the Leonida tokens and Space Grotesk are all live |

### The one blocking defect, and it needs the owner

**Every live page serves `<meta name="robots" content="noindex, follow">`, and
`/sitemap.xml` contains zero `<loc>` entries.**

`SITE_INDEXING` is not set to `on` in the Vercel project. The flag is read at
**build** time, so setting it requires a redeploy, not a restart. Until then
Google will not index a single page, and every piece of content and SEO work
in this repository has no effect.

`robots.txt` is served correctly and advertises all eight sitemaps, so the
moment the flag is set and a build runs, discovery works.

`NEXT_PUBLIC_SITE_URL` is also unset — currently harmless, because Next falls
back to the Vercel URL and `robots.txt` reflects that correctly, but it must
be set to the real origin when the domain is attached, or canonicals will
point at `gta6completion.vercel.app`.

## Not verified, by any milestone so far

Recorded so none of this is mistaken for done:

1. **No browser has rendered any of it.** This session has no browser or
   screenshot tool. Everything above is from source, built HTML, or
   calculation.
2. **No viewport inspection** at 360 / 390 / 768 / 1024 / 1440px. So: no
   confirmation of absence of horizontal overflow, that the mobile menu is
   comfortable to tap, that the palette fits a 360px screen, or that the
   sticky offset is right.
3. **No before/after screenshots**, which the brief's §13 requires for nine
   views.
4. **Contrast is calculated, not observed.** The ratios are arithmetic on the
   token values; they do not account for a token being used somewhere
   unintended, or for text over a semi-transparent surface — the palette and
   header both use `bg-bg/95`, where the effective background depends on what
   is behind it.
5. **No CLS, LCP or Lighthouse measurement.**

Items 1–3 need either a browser tool enabled for the agent or captures from a
local `npm run dev`. Item 4 is partly addressable by auditing which tokens
each component actually uses; item 5 needs the site deployed, which as of
22 November it is not — see [../deploy.md](../deploy.md).
