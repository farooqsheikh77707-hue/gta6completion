import Image from "next/image";

import manifest from "@/lib/landmark-photos.json";

/**
 * A real in-game photograph of the place a page is about.
 *
 * This is the thing the site was missing. Competitors illustrate guides with
 * captures from their own playthroughs; we had nothing, and a page that says
 * a mission happens in Key Lento without showing Key Lento is asking the
 * reader to imagine it.
 *
 * Where these come from, and why they are safe to use: the gtadb.org project
 * publishes its own in-game captures of Leonida landmarks under CC BY 4.0,
 * the same licence as the map tiles we already self-host. We host a copy and
 * credit it on every photo.
 *
 * One important exclusion. The same source carries a paired `rl` file for
 * most landmarks — the real Miami building the place is based on. Those are
 * Google Street View captures and visibly carry Google's watermark. gtadb
 * cannot license Google's imagery onward whatever its own licence file says
 * about image files, so not one of them is used here. Only the `ig` captures,
 * which are gtadb's own work.
 *
 * Rendering: next/image resizes and serves modern formats, with width and
 * height set so nothing shifts as it loads, and `sizes` so a phone does not
 * download a desktop-width file.
 */

type Photo = {
  src: string;
  subject: string;
  district: string | null;
  region: string;
  bytes: number;
};

const PHOTOS = manifest.photos as Record<string, Photo>;

/** Content and the photo set do not always spell a region identically. */
function lookup(region: string): Photo | null {
  const direct = PHOTOS[region];
  if (direct) return direct;

  const wanted = region.trim().toLowerCase();
  for (const [name, photo] of Object.entries(PHOTOS)) {
    if (name.toLowerCase() === wanted) return photo;
  }
  // "Hamlet Correctional" should still find the Hamlet photo.
  for (const [name, photo] of Object.entries(PHOTOS)) {
    const n = name.toLowerCase();
    if (n.length >= 4 && (wanted.startsWith(`${n} `) || wanted.includes(n))) {
      return photo;
    }
  }
  return null;
}

export function LandmarkPhoto({
  region,
  context,
  priority = false,
}: {
  region: string;
  /** What the page is about, so the caption connects picture to subject. */
  context: string;
  priority?: boolean;
}) {
  const photo = lookup(region);
  if (!photo) return null;

  const where = photo.district
    ? `${photo.subject}, ${photo.district}`
    : photo.subject;

  return (
    <figure className="mt-6">
      <Image
        src={photo.src}
        alt={`${where} in ${photo.region}, GTA 6 — the area where ${context} takes place.`}
        width={1120}
        height={630}
        sizes="(max-width: 768px) 100vw, 768px"
        priority={priority}
        className="w-full rounded-card border border-line"
      />
      <figcaption className="mt-2 text-xs text-muted">
        <strong className="text-ink">{where}</strong> in {photo.region}, where{" "}
        {context} takes place. In-game photo by{" "}
        <a
          href="https://map.gtadb.org"
          rel="nofollow noopener"
          target="_blank"
          className="underline hover:text-ink"
        >
          gtadb.org
        </a>{" "}
        under{" "}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          rel="noopener license"
          target="_blank"
          className="underline hover:text-ink"
        >
          CC BY 4.0
        </a>
        .
      </figcaption>
    </figure>
  );
}
