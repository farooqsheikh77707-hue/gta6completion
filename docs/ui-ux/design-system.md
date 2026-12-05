# Completion Atlas — Ink & Gold design system

The single source of truth for colour, type, spacing and layout. Implemented
in [app/globals.css](../../app/globals.css); nothing here is aspirational.

> **Ink & Gold, 6 December 2026.** Third palette, and the first type change.
> It replaces Vice City / Neon Night, which replaced the original Leonida
> Night. The reason was not contrast — the pink passed — but reference: pink
> on midnight is what every GTA fan site looks like, and this one is trying to
> read as a reference work whose figures you can check. The hues are a printed
> atlas instead. `tests/contrast.test.ts` recomputes every figure in the tables
> below from the shipped stylesheet, so a number here that stops being true
> fails the build.

One decision from the M0 review gate has been reversed: **body text now pays
for a webfont.** See [Typography](#typography) for why.

## How theming works

`data-theme` on `<html>`, not Tailwind's `dark:` variant, so a user toggle and
`prefers-color-scheme` share one code path. An inline script in the root
layout applies the saved preference before first paint, which is why there is
no flash and why hydration warnings are suppressed there.

**Dark is the default.** The tracker gets used in dark rooms next to a TV.

Tailwind 4 `@theme inline` maps utilities onto the custom properties, so
`text-muted`, `bg-surface` and `border-line-strong` all resolve through the
theme rather than hardcoding a hex anywhere.

## Colour

Every value below was checked with the WCAG 2.1 formula before it was
committed. Ratios are the **worst case across all three backgrounds**
(`--bg`, `--surface`, `--surface-2`), because a token that passes on the page
background can still fail on an elevated card.

Two things are deliberate rather than tasteful. **Warm neutrals, not grey:**
`--bg` carries a little red and `--text` a little yellow, so the page reads as
ink on stock rather than as a screen. Pure `#000` and `#fff` are never used for
either — the hard-contrast look was considered and rejected because most of
this site is long prose. **One brand colour:** the previous system had four
accents competing, which is why status and identity kept colliding. Gold means
identity or action. Everything else is status, and carries a text label.

### Dark (default)

| Token | Value | Worst ratio | Use |
| --- | --- | --- | --- |
| `--bg` | `#0D0D10` | — | Page background. Warm near-black |
| `--surface` | `#16161B` | — | Cards |
| `--surface-2` | `#201F26` | — | A row inside a card inside the page |
| `--border` | `#2C2B34` | **1.17** | **Decorative only.** See the rule below |
| `--border-strong` | `#7E7C89` | 3.99 | Any edge that carries meaning |
| `--text` | `#F5F2EC` | 14.62 | Body and headings. The colour of stock |
| `--muted` | `#AAA6A0` | 6.75 | Secondary text |
| `--accent` | `#E3A84A` | 7.75 | Gold. Identity and calls to action |
| `--accent-strong` | `#EFB75F` | 9.03 | Hover and pressed. Brighter, not deeper |
| `--accent-2` | `#86B8A8` | 7.34 | Muted sage, the second voice |
| `--highlight` | `#E59267` | 6.72 | Warm clay, for pull-quotes and callouts |
| `--done` | `#74C795` | 8.05 | Complete. Green is reserved for this |
| `--progress` | `#E8D479` | 10.99 | In progress, reported |
| `--disputed` | `#E5A05C` | 7.40 | Sources contradict |
| `--unverified` | `#AAA6A0` | 6.75 | Nobody has checked. Neutral on purpose |
| `--spoiler` | `#B9A2EF` | 7.37 | Hidden content |
| `--danger` | `#F2787F` | 6.04 | Errors and destructive actions |
| `--focus` | `#86B8A8` | 7.34 | Focus ring, never read as gold |

`--progress` is paler and cooler than `--accent` on purpose, so a half-filled
bar cannot be mistaken for the brand.

### Light

Every accent **must** darken here: the dark theme's gold on paper is 1.74 and
fails badly — the same trap each previous palette fell into.

| Token | Value | Worst ratio |
| --- | --- | --- |
| `--bg` / `--surface` / `--surface-2` | `#FAF8F3` / `#FFFFFF` / `#F0ECE2` | — |
| `--border` | `#DED8CA` | **1.20** — decorative only |
| `--border-strong` | `#847F70` | 3.39 |
| `--text` | `#14141A` | 15.55 |
| `--muted` | `#58544A` | 6.40 |
| `--accent` / `--accent-strong` | `#8A5E0F` / `#6F4A08` | 4.83 / 6.69 |
| `--accent-2` / `--focus` | `#256B5B` | 5.34 |
| `--done` | `#2E6A44` | 5.46 |
| `--highlight` | `#9C4F2A` | 4.99 |
| `--progress` / `--warn` | `#69591D` | 5.84 |
| `--disputed` | `#8A5210` | 5.40 |
| `--spoiler` | `#5E42AB` | 6.26 |
| `--danger` | `#B32032` | 5.62 |

The worst case for a light accent is always `--surface-2`, not the white card:
an earlier palette passed on two surfaces and failed on the third, which is why
the test checks all three.

### Gradients

| Token | Value |
| --- | --- |
| `--gradient-sunset` (dark) | `#E3A84A → #E59267 → #C2703C` |
| `--gradient-night` (dark) | `#16161B → #1D1A18 → #141318` |

Warm the whole way across. A first draft ended both on the sage, and a
screenshot showed the hero's bottom-right corner going visibly green against a
warm page: the one cool token in the system is fine as a text colour and wrong
as half of a wash.

Never behind body copy. A gradient under text makes contrast unmeasurable, and
every other number in this file depends on being able to measure it.

### Three colour rules

1. **An accent surface takes dark text in the dark theme, never white.**
   White on `#E3A84A` is 2.11 and fails at every size; `#0D0D10` on it is 9.21
   and passes. This rule has now outlived three palettes — white failed on the
   pink at 3.04 and on the original coral at 2.84, for the same reason. In the
   light theme the reverse holds: the accent darkens to `#8A5E0F`, where white
   passes and dark text does not. So the button text colour flips with the
   theme, and `tests/contrast.test.ts` asserts both directions.
2. **`--border` is decorative.** At 1.17 worst case it cannot be the only
   indication of a control's boundary — WCAG 1.4.11 wants 3:1 for that. Inputs,
   checkboxes, toggles and anything whose edge is the affordance use
   `--border-strong`. Card outlines and dividers may use `--border`.
3. **The gold is never a status.** It is identity and calls to action. Status
   uses `--done`, `--progress`, `--disputed`, `--unverified`. This matters
   because a brand colour used for "confirmed in game" makes a verified item
   read as an alert.

### Status colour is never the only signal

Every status renders a text label beside its colour, and
[components/Badge.tsx](../../components/Badge.tsx) also carries a
plain-language explanation per status in a `title`.

One correction was made while re-pointing the tones: `unverified` and
`disputed` previously shared the danger red, which conflated *nobody has
checked this* with *sources contradict each other*. Only the second is a
warning. `unverified` is now neutral grey and `disputed` is amber. **Labels
and help text are unchanged — this is a colour correction, not a change of
status.**

## Typography

Three faces, each doing one job.

| Role | Face | Why |
| --- | --- | --- |
| Display | **Instrument Serif** 400 (+ italic) | The site's claim is that a person wrote and sourced this. A serif headline says so before the words do |
| Body, UI | **Inter** | One voice on every machine |
| Figures | **JetBrains Mono** 400/500/700, tabular | A column of numbers that does not dance as it updates |

All three are self-hosted by `next/font/google`, subset to Latin, with
`display: swap` and a metric-matched fallback: **no request to Google at
runtime and no layout shift.**

**Body text now pays for a webfont**, reversing the M0 decision. next/font
emits a preloaded, same-origin, subset woff2, so the cost is one file from this
domain rather than a round trip to someone else's. Against that, a serif
heading over Segoe UI on Windows and -apple-system on a Mac gave the site a
different voice on every machine, which is the opposite of what a design system
is for.

### The display face is attached to sizes, not to tags

This is the rule most likely to be "tidied" back, so: `.text-hero`,
`.text-page-title`, `.text-section` and `.font-display` carry the serif.
`h1`–`h6` do **not**.

It was the other way round first, and a screenshot showed why it cannot be.
Plenty of headings here are small by design — `<h2 class="font-semibold
text-ink">` inside a card inherits 14px — and a 14px serif does not read as a
choice, it reads as a font that failed to load. Tying the serif to the size
means the document outline and the visual hierarchy stop having to be the same
decision: a heading that is really a label keeps the body face.

Instrument Serif ships **one weight**. `font-synthesis-weight: none` is set on
all four display classes, so a leftover `font-bold` renders as drawn instead of
having its stems smeared thicker by the browser. Headings that want emphasis
get size or colour, never a heavier face.

### Responsive scale

Defined as `--text-*` tokens so the hero needs no breakpoint overrides. The
serif carries detail at size, so the top of the scale goes further than a
grotesk could without shouting:

| Utility | Value | Range |
| --- | --- | --- |
| `text-hero` | `clamp(2.5rem, 6vw, 4.25rem)` | 40 → 68px |
| `text-page-title` | `clamp(1.875rem, 4vw, 2.75rem)` | 30 → 44px |
| `text-section` | `clamp(1.375rem, 2.5vw, 1.875rem)` | 22 → 30px |

Card titles (17–20px), body (15–16px) and supporting text (13–14px) use
Tailwind's own `text-lg` / `text-base` / `text-sm`, which already match.

Display tracking is `-0.005em`, not the `-0.015em` the grotesk used: Instrument
Serif is already tightly fitted, and pulling it tighter collapses the gap
between the serifs of adjacent letters at hero size. Leading is 1.1, and 1.02
at `text-hero`.

### Figures

`.figure` pairs the mono face with `tabular-nums`. Every count, percentage,
time and table column uses it, which on a tracker is most of what changes.
Tailwind's own `font-mono` and `tabular-nums` cover one-offs.

## The mark

A tick knocked out of a map pin — "completion" and "atlas" in one shape.
Nothing in it is Rockstar's: no Leonida coastline, no official typeface.

The tick is a **hole** (`fill-rule: evenodd`), not a second coloured shape, so
the mark works on the page, on a card, on a gold fill and in a browser tab
without a theme-aware second colour. A two-colour mark would need light and
dark variants, and they would drift.

Geometry lives in [components/Logo.tsx](../../components/Logo.tsx) and is
repeated in four places that cannot import a React component — `app/icon.svg`,
`app/apple-icon.tsx`, `app/opengraph-image.tsx`.
[tests/logo.test.ts](../../tests/logo.test.ts) pins the path data in all of
them, so the duplication is deliberate and visible rather than a slow drift.

The favicon is transparent on purpose: the gold is 9.21 on our ink and 5.36 on
our paper, so one file is legible in both light and dark browser chrome. The
touch icon is separate because iOS composites transparency onto black.

## Layout

Until M1 the width was one `max-w-3xl` on `<main>`, which made every page —
including the map — a 768px column. Pages now declare their own canvas with
[components/Container.tsx](../../components/Container.tsx):

| Width | Token | Size | For |
| --- | --- | --- | --- |
| `reading` | `--container-reading` | 48rem / 768px | Prose and single records |
| `content` | `--container-content` | 68rem / 1088px | Tracker, homepage sections |
| `wide` | `--container-wide` | 88rem / 1408px | Database grids, map |

`reading` is the **default**, so adopting the component changed nothing
visually, and widening a page is now a one-word edit in its own milestone.
Reading pages stay narrow on purpose: a 1400px line of body text is harder to
read, not easier.

`<main>` keeps the horizontal padding (`px-4`) and no max-width. A page that
returns early — the damaged-share-link branch, for instance — needs its own
`<Container>`, or it renders full-bleed.

### Radius and spacing

`--radius-card` is `0.5rem` (8px) and generates `rounded-card`. It was 12px,
which reads as a card UI; a reference work wants a squarer edge. Corners are
softened, not rounded off.

Spacing uses Tailwind's default 0.25rem scale; there is no custom spacing
scale, because a second one is a liability.

`.rule-above` is a 1px top border plus padding — the one piece of decoration in
the system. An atlas separates its sections with a rule, not a drop shadow, and
a single line cannot compete with the content the way a card border does.

Badges have **no fill**: a text colour and a hairline only. Each tone used to
be a tinted pill, and a requirement page carries eight or nine of them, which
read as nine competing buttons rather than as annotations. They are set in
10px uppercase so they do not read as part of the sentence beside them.

## Accessibility baseline

Already global, and not to be regressed:

- `:focus-visible` outline, 2px in `--focus` with a 2px offset, everywhere.
- `.row-tap` enforces a 44px minimum height on checkbox rows, where the whole
  row is the tap target.
- `prefers-reduced-motion: reduce` flattens all animation and transition
  durations.
- `text-size-adjust: 100%` stops iOS Safari auto-zooming the search input.
- `scroll-padding-top` keeps a sticky header off in-page anchor targets.
- `.sr-only` for visually hidden text.
- The project's `audit:html` check covers canonicals, noindex/nofollow
  coherence, form-label association, accessible names and `noopener`, and runs
  over every prerendered page.

Contrast is verified by calculation (above), and the Ink & Gold change was also
checked in a real browser at 390px and 1440px in both themes, over headless
Chrome. Two defects were found that way and could not have been found any other
way:

- the theme toggle used the characters `☀` and `☾`, and Windows resolves `☀`
  through Segoe UI Emoji as a **full-colour orange sun** — so the least
  important control in the header was the only solid block of colour on the
  page. Both are inline SVG in `currentColor` now;
- the hero wash ended on the sage and went visibly green against a warm page.

Neither looked wrong in the markup.

## Changing the palette

The checklist, because this has now been got wrong twice:

1. edit the two blocks in `app/globals.css`, keeping the stated ratio beside
   each hex — the test compares the comment against the arithmetic;
2. update every file that cannot read a custom property. These are listed in
   `tests/contrast.test.ts`: the two maps, the two ImageResponse surfaces, the
   overlay themes, the favicon, the touch icon and `app/layout.tsx`'s
   `themeColor`;
3. add the outgoing hexes to that file's `RETIRED` list.

Step 2 is the one that gets missed. The Ink & Gold change found
`app/api/og/route.tsx` and `lib/overlay.ts` still painting in the **first**
palette — two generations behind, because neither was on the checked-files list
when the second shipped. Both are on it now.

**Renaming a token is a separate hazard.** Tailwind silently drops a class it
does not recognise, so `bg-elevated` and `stroke-border-strong` both compiled
to nothing — no warning, no build failure, just an element with no hover and
four SVG baselines that never drew. `tests/tailwind-classes.test.ts` builds a
design system from the shipped `app/globals.css` and asks Tailwind whether each
class in `app/` and `components/` generates any CSS at all, so a token renamed
in `@theme` fails at every stale call site by name and line. Run it after any
change to the `@theme` blocks.
