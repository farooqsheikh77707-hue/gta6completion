import { cx } from "@/lib/cx";

/**
 * The page canvas.
 *
 * Until M1 the width lived in one `max-w-3xl` on `<main>` in the root layout,
 * which made every page — including the map — a 768px column. Pages now
 * declare their own width, because the right answer differs by page type:
 *
 *   reading  768px   prose and single records. A 1400px line of body text is
 *                    harder to read, not easier, so these stay narrow.
 *   content  1088px  the tracker and the homepage's sections.
 *   wide     1408px  database grids and the map, which need the room.
 *
 * `reading` is the default so that adopting this component changes nothing,
 * and widening a page is a one-word edit in its own milestone.
 */
const WIDTH = {
  reading: "max-w-reading",
  content: "max-w-content",
  wide: "max-w-wide",
} as const;

export type ContainerWidth = keyof typeof WIDTH;

export function Container({
  children,
  width = "reading",
  className,
}: {
  children: React.ReactNode;
  width?: ContainerWidth;
  className?: string;
}) {
  return (
    <div className={cx("mx-auto w-full", WIDTH[width], className)}>
      {children}
    </div>
  );
}
