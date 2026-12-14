# Completion Atlas — Leonida Neon design system

The single source of truth for colour, type, spacing and layout. Implemented
in [app/globals.css](../../app/globals.css); nothing here is aspirational.

> **Leonida Neon, 14 December 2026.** Fourth palette, and the second type
> change. The owner asked for a next-generation look with a GTA 6 theme, so
> the site goes back to a Vice City night: neon pink and cyan over a deep
> violet ink, with a sunset gradient for the one thing on each screen that is
> meant to be pressed. It replaces Ink & Gold (6 to 14 December), which had
> moved away from pink to read as a printed atlas. Nothing here is
> Rockstar's: the palms, floor grid and glow are drawn in CSS and SVG of our
> own, and the type is open-licence. `tests/contrast.test.ts` recomputes every
> figure in the tables below from the shipped stylesheet, so a number here that
> stops being true fails the build.

## How theming works

`data-theme` on `<html>`, not Tailwind's `dark:` variant, so a user toggle and
`prefers-color-scheme` share one code path. An inline script in the root
layout applies the saved preference before first paint, which is why there is
no flash and why hydration warnings are suppressed there.

**Dark is the default.** The tracker gets used in dark rooms next to a TV, and
the neon look is a night look.

Tailwind 4 `@theme inline` maps utilities onto the custom properties, so
`text-muted`, `bg-surface` and `border-line-strong` all resolve through the
theme rather than hardcoding a hex anywhere.

## Colour

Every value below was checked with the WCAG 2.1 formula before it was
committed. Ratios are against `--bg`, and the test also holds every text token
to 4.5 on `--surface` and `--surface-2`, because a token that passes on the
page background can still fail on an elevated card.

**One brand colour:** neon pink means identity or action. Cyan is the second
voice (taglines, focus, small labels). Everything else is status, and carries
a text label.

### Dark (default)

| Token | Value | Ratio on bg | Use |
| --- | --- | --- | --- |
| `--bg` | `#0A0612` | — | Page background. Violet-black night |
| `--surface` | `#140C20` | — | Cards |
| `--surface-2` | `#1E142E` | — | A row inside a card inside the page |
| `--border` | `#2F2244` | **1.37** | **Decorative only.** See the rule below |
| `--border-strong` | `#8A7AA6` | 5.17 | Any edge that carries meaning |
| `--text` | `#FAF3FF` | 18.45 | Body and headings |
| `--muted` | `#B8AACC` | 9.22 | Secondary text |
| `--accent` | `#FF3D9A` | 6.10 | Neon pink. Identity and calls to action |
| `--accent-strong` | `#FF6CB3` | 7.68 | Hover and pressed. Brighter, not deeper |
| `--accent-2` | `#2FE6E0` | 12.90 | Neon cyan, the second voice |
| `--highlight` | `#FF9F45` | 9.83 | Sunset orange, for callouts |
| `--done` | `#4FE39A` | 12.20 | Complete. Green is reserved for this |
| `--progress` / `--warn` | `#FFE066` | 15.37 | In progress, reported |
| `--disputed` | `#FFAD5C` | 10.87 | Sources contradict |
| `--unverified` | `#B8AACC` | 9.22 | Nobody has checked. Neutral on purpose |
| `--spoiler` | `#C4A3FF` | 9.57 | Hidden content |
| `--danger` | `#FF6273` | 6.92 | Errors and destructive actions |
| `--focus` | `#2FE6E0` | 12.90 | Focus ring, never read as the brand |

### Light

Every accent **must** darken here: the dark theme's pink is 3.29 on white and
3.11 on the light page, and fails for text — the same trap each previous
palette fell into.

| Token | Value | Ratio on bg |
| --- | --- | --- |
| `--bg` / `--surface` / `--surface-2` | `#FBF7FF` / `#FFFFFF` / `#F1E9F9` | — |
| `--border` | `#E2D6EE` | **1.32** — decorative only |
| `--border-strong` | `#857899` | 3.86 |
| `--text` | `#1A1226` | 17.14 |
| `--muted` | `#5A4E6E` | 7.22 |
| `--accent` / `--accent-strong` | `#B3106A` / `#8F0D55` | 6.21 / 8.42 |
| `--accent-2` / `--focus` | `#0A6B74` | 5.89 |
| `--done` | `#1D6E45` | 5.89 |
| `--highlight` | `#A3460C` | 5.77 |
| `--progress` / `--warn` | `#6B580A` | 6.56 |
| `--disputed` | `#8A490E` | 6.53 |
| `--spoiler` | `#6034B5` | 7.47 |
| `--danger` | `#B01F3A` | 6.40 |

### Gradients and glow

| Token | Value |
| --- | --- |
| `--gradient-sunset` | `#FF3D9A → #FF6A5C → #FFB347`, at 115° |
| `--gradient-night` | Pink and cyan radial glows over a violet linear wash |
| `--glow` / `--glow-2` | Soft pink and cyan box-shadows for the pressed-looking things |

The sunset fills the primary button (`.btn-neon`), the logo tile, the
underline under the active nav link and the short bar before each section
heading. `.text-neon` clips it to one or two words of a headline, never a
sentence. The night gradient sits behind the hero only.

Never behind body copy. A gradient under text makes contrast unmeasurable, and
every other number in this file depends on being able to measure it. The
`.btn-neon` label is `#0A0612` on the sunset, which passes on every stop.

### Three colour rules

1. **An accent surface takes dark text in the dark theme, never white.**
   White on `#FF3D9A` is 3.29 and fails for text; `#0A0612` on it is 6.10. In
   the light theme the reverse holds: the accent darkens to `#B3106A`, where
   white passes and dark text does not. So the button text colour flips with
   the theme, and `tests/contrast.test.ts` asserts both directions.
2. **`--border` is decorative.** At 1.37 it cannot be the only indication of a
   control's boundary — WCAG 1.4.11 wants 3:1 for that. Inputs, checkboxes,
   toggles and anything whose edge is the affordance use `--border-strong`.
   Card outlines and dividers may use `--border`.
3. **The pink is never a status.** It is identity and calls to action. Status
   uses `--done`, `--progress`, `--disputed`, `--unverified`.

### Status colour is never the only signal

Every status renders a text label beside its colour, and
[components/Badge.tsx](../../components/Badge.tsx) also carries a
plain-language explanation per status in a `title`.

## Typography

| Role | Face | Why |
| --- | --- | --- |
| Display | **Oswald** 600/700, uppercase at hero size | A tall condensed sans reads as a game title and fits long Spanish headings on a phone |
| Body | **Inter** | Built for screens; long Spanish prose stays readable at 16px |
| Figures | System monospace, `tabular-nums` | A column of numbers that does not dance as it updates, with no font download |

Both webfonts come through `next/font/google`, self-hosted with the build and
`display: swap`, so they load from our own domain. The redesign dropped two
families (a display serif with its italic, and a mono), so the homepage
preloads two font files instead of four.

### The display face is attached to sizes

`.text-hero`, `.text-page-title`, `.text-section` and `.font-display` carry
Oswald. The hero is 700 and uppercase; the other steps are 600 in sentence
case. Every `h2.text-section` gets a short sunset bar before it.

### Responsive scale

| Step | Value |
| --- | --- |
| `--text-hero` | `clamp(2.5rem, 6.4vw, 4.75rem)` — 40 to 76px |
| `--text-page-title` | `clamp(2rem, 4.4vw, 3rem)` — 32 to 48px |
| `--text-section` | `clamp(1.5rem, 2.8vw, 2rem)` — 24 to 32px |

### Motion

Cards lift by a few pixels and pick up a pink edge on hover; the primary
button lifts and glows. `prefers-reduced-motion` turns every transform off.
Nothing animates on its own.

## The mark

A tick knocked out of a map pin — "completion" and "atlas" in one shape.
Nothing in it is Rockstar's: no Leonida coastline, no official typeface.

The tick is a **hole** (`fill-rule: evenodd`), not a second coloured shape, so
the mark works on the page, on a card, on a sunset fill and in a browser tab
without a theme-aware second colour. A two-colour mark would need light and
dark variants, and they would drift.

Geometry lives in [components/Logo.tsx](../../components/Logo.tsx) and is
repeated in four places that cannot import a React component — `app/icon.svg`,
`app/apple-icon.tsx`, `app/opengraph-image.tsx`.
[tests/logo.test.ts](../../tests/logo.test.ts) pins the path data in all of
them, so the duplication is deliberate and visible rather than a slow drift.

The favicon is transparent on purpose: the pink is 6.10 on our night and 3.11
on our light paper (over the 3:1 a graphic needs), so one file is legible in both light and dark browser chrome. The
touch icon is separate because iOS composites transparency onto black.

## Layout

Until M1 the width was one `max-w-3xl` on `<main>`, which made every page —
including the map — a 768px column. Pages now declare their own canvas with
[components/Container.tsx](../../components/Container.tsx):

| Width | Token | Size | For |
| --- | --- | --- | --- |
| `reading` | `--container-reading` | 48rem / 768px | Prose and single records |
| `content` | `--container-content` | 72rem / 1152px | Tracker, homepage sections |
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
