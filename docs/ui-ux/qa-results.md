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
