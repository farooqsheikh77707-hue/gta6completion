/**
 * The Completion Atlas mark: a tick knocked out of a map pin.
 *
 * Two ideas the site is actually about, in one shape — "completion" and
 * "atlas". Nothing here is Rockstar's: no Leonida coastline, no official
 * typeface, no logo derivative. A pin and a tick are both generic enough to
 * own and specific enough to mean something.
 *
 * Why the tick is a hole rather than a second coloured shape: a knockout shows
 * whatever is behind it, so the mark works on the page, on a card, on a gold
 * fill and in a browser tab without needing a theme-aware second colour. A
 * two-colour mark would need light and dark variants and they would drift.
 *
 * The geometry is a 32×32 grid, head centred at (16, 12) with radius 9.33, and
 * the tick sits inside that circle with ~2.45 units of stroke weight. At a
 * 16px favicon that is a 1.2px opening — thin, but the smallest legible
 * version of this idea. Anything more detailed disappears at tab size, which
 * is why there is no outline, no shadow and no inner ring.
 */

/** The pin outline. Scaled from a 24-grid pin, hence the thirds. */
const PIN =
  "M16 2.667 C10.84 2.667, 6.667 6.84, 6.667 12 c0 7, 9.333 17.333, 9.333 17.333 s9.333-10.333, 9.333-17.333 c0-5.16, -4.173-9.333, -9.333-9.333 z";

/** The tick, as a closed polygon so `evenodd` can punch it out of the pin. */
const TICK =
  "M10.13 12.88 L14.39 17.13 L22.16 9.36 L20.25 7.45 L14.39 13.32 L12.04 10.97 z";

export function LogoMark({
  className = "h-6 w-6",
  title,
}: {
  className?: string;
  /** Pass a title only where the mark is the sole content of a link. */
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      // currentColor, so the mark takes the colour of whatever it sits in and
      // there is only ever one mark to maintain.
      fill="currentColor"
      fillRule="evenodd"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path d={`${PIN} ${TICK}`} />
    </svg>
  );
}

/**
 * Mark plus wordmark, for the header and anywhere the brand is stated.
 *
 * "Completion Atlas" is set in the display serif at a size where its serifs
 * survive, and tracked out slightly because a short two-word lockup set tight
 * reads as one word. The mark is gold; the words are ink. Two gold elements
 * side by side made the mark invisible — it stopped being a logo and became a
 * bullet point.
 */
export function LogoLockup({
  className,
  wordmarkClassName = "text-[1.0625rem]",
}: {
  className?: string;
  wordmarkClassName?: string;
}) {
  return (
    <span className={`flex items-center gap-2 ${className ?? ""}`}>
      <LogoMark className="h-[1.375rem] w-[1.375rem] shrink-0 text-accent" />
      <span
        className={`font-display leading-none tracking-[0.005em] text-ink ${wordmarkClassName}`}
      >
        Completion Atlas
      </span>
    </span>
  );
}
