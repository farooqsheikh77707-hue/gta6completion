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

### Dark (default)

| Token | Value | Worst ratio | Use |
| --- | --- | --- | --- |
| `--bg` | `#0B1020` | — | Page background |
| `--surface` | `#121B2B` | — | Cards |
| `--surface-2` | `#1B293B` | — | Elevated surfaces, inset rows |
| `--border` | `#29394D` | **1.25** | **Decorative only.** See the rule below |
| `--border-strong` | `#6B7C94` | 3.46 | Any edge that carries meaning |
| `--text` | `#F5F7FB` | 13.72 | Body and headings |
| `--muted` | `#AAB7CA` | 7.24 | Secondary text |
| `--accent` | `#FF6482` | 5.18 | Vice coral. Identity and calls to action |
| `--accent-strong` | `#FF4D6F` | 4.59 | Hover and pressed states |
| `--accent-2` | `#42D6CE` | 8.23 | Leonida teal |
| `--highlight` | `#F4C66A` | 9.20 | Sunset gold |
| `--done` | `#42D6CE` | 8.23 | Settled, verified, complete |
| `--progress` | `#F4C66A` | 9.20 | In progress, reported |
| `--disputed` | `#F0A63C` | 7.17 | Sources contradict |
| `--unverified` | `#AAB7CA` | 7.24 | Nobody has checked. Neutral on purpose |
| `--spoiler` | `#A78BFA` | 5.41 | Hidden content |
| `--danger` | `#FF5C6C` | 4.91 | Errors and destructive actions |
| `--focus` | `#42D6CE` | 8.23 | Focus ring, distinct from coral |

### Light

Coral and teal **must** darken here: `#FF6482` on white is 2.3 and fails.

| Token | Value | Worst ratio |
| --- | --- | --- |
| `--bg` / `--surface` / `--surface-2` | `#F7F8FB` / `#FFFFFF` / `#EEF1F6` | — |
| `--border` | `#D8DEE8` | **1.19** — decorative only |
| `--border-strong` | `#7C8899` | 3.18 |
| `--text` | `#0B1020` | 16.72 |
| `--muted` | `#4C5A6E` | 6.19 |
| `--accent` / `--accent-strong` | `#C62A50` / `#A81F42` | 4.82 / 6.31 |
| `--accent-2` / `--done` / `--focus` | `#0C6F6A` | 5.30 |
| `--highlight` / `--progress` | `#8A5A00` | 5.24 |
| `--disputed` | `#9A5B00` | 4.79 |
| `--spoiler` | `#6D47C7` | 5.49 |
| `--danger` | `#C0243A` | 5.22 |

### Three colour rules

1. **A coral surface takes dark text, never white.** White on `#FF6482` is
   2.84 and fails at every size; `#0B1020` on it is 6.67 and passes. In light
   theme the reverse holds: coral darkens to `#C62A50`, where white text is
   5.46 and dark text is only 3.47. So the button text colour flips with the
   theme, and both directions are checked.
2. **`--border` is decorative.** At 1.25 worst case it cannot be the only
   indication of a control's boundary — WCAG 1.4.11 wants 3:1 for that. Inputs,
   checkboxes, toggles and anything whose edge is the affordance use
   `--border-strong`. Card outlines and dividers may use `--border`.
3. **Coral is never a status.** It is identity and calls to action. Status uses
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
