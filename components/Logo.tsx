/**
 * The Completion Atlas mark: a tick knocked out of a map pin.
 *
 * Two ideas the site is actually about, in one shape — "completion" and
 * "atlas". Nothing here is Rockstar's: no Leonida coastline, no official
 * typeface, no logo derivative. A pin and a tick are both generic enough to
 * own and specific enough to mean something.
 *
 * Why the tick is a hole rather than a second coloured shape: a knockout shows
 * whatever is behind it, so the mark works on the page, on a card, on a pink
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
 * The mark sits knocked out of a small sunset tile, like an app icon, so the
 * pin keeps its shape against the pink of the word beside it. The wordmark
 * is set in the condensed display face in capitals, with "Atlas" in the
 * neon gradient. The pink tile and the pink word are separated by the dark
 * mark, which is what keeps the logo from reading as a bullet point.
 */
export function LogoLockup({
  className,
  wordmarkClassName = "text-[1.125rem]",
}: {
  className?: string;
  wordmarkClassName?: string;
}) {
  return (
    <span className={`flex items-center gap-2.5 ${className ?? ""}`}>
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-[0.6rem] shadow-[0_4px_18px_-6px_var(--glow)]"
        style={{ backgroundImage: "var(--gradient-sunset)" }}
      >
        <LogoMark className="h-[1.2rem] w-[1.2rem] text-[#0a0612]" />
      </span>
      <span
        className={`font-display leading-none font-bold tracking-[0.04em] text-ink uppercase ${wordmarkClassName}`}
      >
        Completion <span className="text-neon">Atlas</span>
      </span>
    </span>
  );
}
