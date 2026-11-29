# Completion Atlas — Leonida Night design system

The single source of truth for colour, type, spacing and layout. Implemented
in [app/globals.css](../../app/globals.css); nothing here is aspirational.

Four decisions were taken by the owner at the M0 review gate and are recorded
in [current-state-audit.md](current-state-audit.md) §10: headings-only
webfont, data-gated database sections, three container widths, and one merged
sticky desktop header.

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

> **Vice City / Neon Night, 29 November 2026.** The palette below replaces
> the original Leonida Night set, following the design brief of that date.
> The hues are the brief's; `--muted` and `--surface-2` are not, and the
> reasons are in `app/globals.css` beside them. `tests/contrast.test.ts` now
> recomputes every figure in these tables from the shipped stylesheet, so a
> number here that stops being true fails the build.

### Dark (default)

| Token | Value | Worst ratio | Use |
| --- | --- | --- | --- |
| `--bg` | `#10131D` | — | Page background. Brief: Midnight |
| `--surface` | `#191E2B` | — | Cards. Brief: Dark slate |
| `--surface-2` | `#222839` | — | Elevated surfaces, inset rows |
| `--border` | `#2B3245` | **1.15** | **Decorative only.** See the rule below |
| `--border-strong` | `#78839A` | 3.85 | Any edge that carries meaning |
| `--text` | `#F1F3F8` | 13.22 | Body and headings. Brief: Off-white |
| `--muted` | `#A1A9B9` | 6.21 | Secondary text |
| `--accent` | `#FF4FA3` | 4.82 | Vice City pink. Identity and calls to action |
| `--accent-strong` | `#FF5AA9` | 5.09 | Hover and pressed. Brighter, not deeper |
| `--accent-2` | `#36D6CF` | 8.16 | Ocean teal |
| `--highlight` | `#FF8057` | 5.93 | Sunset orange |
| `--done` | `#5FD68A` | 8.02 | Complete. Green is reserved for this |
| `--progress` | `#F5C95D` | 9.36 | In progress, reported. Golden yellow |
| `--disputed` | `#F0A63C` | 7.15 | Sources contradict |
| `--unverified` | `#A1A9B9` | 6.21 | Nobody has checked. Neutral on purpose |
| `--spoiler` | `#A78BFA` | 5.39 | Hidden content |
| `--danger` | `#FF5C6C` | 4.89 | Errors and destructive actions |
| `--focus` | `#36D6CF` | 8.16 | Focus ring, distinct from pink |

### Light

Every accent **must** darken here: the brief's pink on white is 2.57 and
fails, the same trap the old coral fell into at 2.3.

| Token | Value | Worst ratio |
| --- | --- | --- |
| `--bg` / `--surface` / `--surface-2` | `#F7F8FB` / `#FFFFFF` / `#EEF1F6` | — |
| `--border` | `#D8DEE8` | **1.19** — decorative only |
| `--border-strong` | `#7C8899` | 3.18 |
| `--text` | `#10131D` | 16.37 |
| `--muted` | `#4C5A6E` | 6.19 |
| `--accent` / `--accent-strong` | `#B53874` / `#992F62` | 4.90 / 6.31 |
| `--accent-2` / `--focus` | `#1D7470` | 4.90 |
| `--done` | `#33744B` | 4.96 |
| `--highlight` | `#A15137` | 4.95 |
| `--progress` / `--warn` | `#7B652F` | 4.95 |
| `--disputed` | `#9A5B00` | 4.79 |
| `--spoiler` | `#6D47C7` | 5.49 |
| `--danger` | `#C0243A` | 5.22 |

The light accents were darkened past the brief's values a second time: at the
first pass they measured exactly 4.50 on `--surface-2`, which passes AA and
leaves no margin at all. The test checks all three surfaces, which is how
that was caught.

### Gradients

| Token | Value |
| --- | --- |
| `--gradient-sunset` | `#FF4FA3 → #FF8057 → #F5C95D` (brief's Sunset) |
| `--gradient-night` | `#191E2B → #292344 → #174D59` (brief's Vice City night) |

Never behind body copy. A gradient under text makes contrast unmeasurable,
and every other number in this file depends on being able to measure it.

### Three colour rules

1. **An accent surface takes dark text in the dark theme, never white.**
   White on `#FF4FA3` is 3.04 and fails at every size; `#10131D` on it is
   6.09 and passes. This rule outlived a full palette change — white on the
   old coral failed at 2.84 for the same reason. In light theme the reverse
   holds: the accent darkens to `#B53874`, where white text passes and dark
   text does not. So the button text colour flips with the theme, and
   `tests/contrast.test.ts` asserts both directions rather than restating
   them.
2. **`--border` is decorative.** At 1.15 worst case it cannot be the only
   indication of a control's boundary — WCAG 1.4.11 wants 3:1 for that. Inputs,
   checkboxes, toggles and anything whose edge is the affordance use
   `--border-strong`. Card outlines and dividers may use `--border`.
3. **The pink is never a status.** It is identity and calls to action. Status uses
   `--done`, `--progress`, `--disputed`, `--unverified`. This matters because
   the previous accent was emerald, so badges used "accent" to mean *verified*
   — carried over unchanged, every verified item would have rendered in a
   colour that reads as an alert.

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

| Role | Face |
| --- | --- |
| Headings `h1`–`h6` | **Space Grotesk** 500/700 |
| Body, UI, data | System stack (`ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, …`) |
| Figures in columns | Same, with Tailwind's `tabular-nums` |

Space Grotesk is self-hosted by `next/font/google`, subset to Latin, with
`display: swap` and a metric-matched fallback, so there is **no request to
Google at runtime and no layout shift**. Built output: three woff2 files
totalling ~47 KB.

Body text deliberately pays for no webfont. The reason is in the CSS: the
checklist has to paint immediately on a phone next to a TV. Headings are few
and large, which is where a distinctive face earns its cost.

### Responsive scale

Defined as `--text-*` tokens so the hero needs no breakpoint overrides:

| Utility | Value | Range |
| --- | --- | --- |
| `text-hero` | `clamp(2.25rem, 5vw, 3.5rem)` | 36 → 56px |
| `text-page-title` | `clamp(1.75rem, 3.5vw, 2.5rem)` | 28 → 40px |
| `text-section` | `clamp(1.35rem, 2.5vw, 1.75rem)` | 21.6 → 28px |

Card titles (17–20px), body (15–16px) and supporting text (13–14px) use
Tailwind's own `text-lg` / `text-base` / `text-sm`, which already match.

Headings carry `letter-spacing: -0.015em`, set once globally.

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

`--radius-card` is `0.75rem` (12px), the middle of the approved 10–14px, and
generates `rounded-card`. Spacing uses Tailwind's default 0.25rem scale; there
is no custom spacing scale, because a second one is a liability.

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

Contrast is verified by calculation (above). It is **not** verified in a
browser, and no viewport inspection at 360/390/768/1024/1440px has been done
— that needs a browser tool or local screenshots. See audit §1.

## What M1 did not do

M1 is infrastructure. The palette is live and every page is on the container
system, but no page has been widened and no new component has been built yet.
`GlobalHeader`, `GlobalSearch`, `EntityCard` and the rest arrive in M2–M4 per
[route-redesign-plan.md](route-redesign-plan.md).
