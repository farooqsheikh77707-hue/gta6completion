import regionBoxes from "@/lib/region-boxes.json";

/**
 * Where in Leonida something happens, drawn on the real map.
 *
 * This is the answer to "we have no screenshots". Competitors illustrate a
 * mission with captures from their own playthrough, which we cannot do. What
 * we can do — and most of them do not, per mission — is show the place on an
 * actual map of Leonida.
 *
 * Both halves are licensed and self-hosted:
 *   - the tiles are gtadb.org's, CC BY 4.0, already under /public/map-tiles;
 *   - the region boxes are derived from that project's landmark data, also
 *     CC BY 4.0, in content/region-boxes.json.
 *
 * Honesty about precision. The mapping from the landmark coordinate system
 * onto the tile grid is DERIVED, not documented — the two extents are assumed
 * to match, and their aspect ratios agree to about 2%. That is why this draws
 * an AREA and never a pin. A box tolerates a couple of percent of drift; a pin
 * claims a precision we have not earned. The caption says so.
 *
 * Twelve zoom-0 tiles, 256px each, as plain <image> elements. No JavaScript,
 * no map library, no layout shift — the viewBox fixes the aspect ratio.
 */

type Box = { landmarks: number; x1: number; x2: number; y1: number; y2: number };

const BOXES = regionBoxes.regions as Record<string, Box>;

const TILE = 256;
const COLS = 3;
const ROWS = 4;
const W = COLS * TILE;
const H = ROWS * TILE;

/** Region names vary a little between our content and the landmark data. */
function lookup(region: string): { name: string; box: Box } | null {
  const direct = BOXES[region];
  if (direct) return { name: region, box: direct };

  const wanted = region.trim().toLowerCase();
  for (const [name, box] of Object.entries(BOXES)) {
    if (name.toLowerCase() === wanted) return { name, box };
  }
  // "Hamlet Correctional" should still find "Hamlet".
  for (const [name, box] of Object.entries(BOXES)) {
    const n = name.toLowerCase();
    if (wanted.startsWith(`${n} `) || wanted.includes(n)) {
      return { name, box };
    }
  }
  return null;
}

export function RegionMap({
  region,
  label,
}: {
  region: string;
  /** What is being located, for the caption and the alt text. */
  label: string;
}) {
  const found = lookup(region);
  if (!found) return null;

  const { name, box } = found;

  /*
   * A box that covers a third of the map is not a location, it is a shrug.
   * "Leonida" spans 37% and Mariana County 31%, so highlighting either shows
   * the reader almost the whole state and implies we know more than we do.
   * Above a quarter of the map, the sentence naming the region does the job
   * better than a picture.
   */
  if ((box.x2 - box.x1) * (box.y2 - box.y1) > 0.25) return null;
  const x = box.x1 * W;
  const y = box.y1 * H;
  const w = Math.max(18, (box.x2 - box.x1) * W);
  const h = Math.max(18, (box.y2 - box.y1) * H);

  const tiles: { key: string; x: number; y: number; href: string }[] = [];
  for (let ty = 0; ty < ROWS; ty += 1) {
    for (let tx = 0; tx < COLS; tx += 1) {
      tiles.push({
        key: `${tx}-${ty}`,
        x: tx * TILE,
        y: ty * TILE,
        href: `/map-tiles/0/0,${ty},${tx}.jpg`,
      });
    }
  }

  return (
    <figure className="mt-6">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full max-w-sm rounded-card border border-line"
        role="img"
        aria-label={`Mapa de Leonida con ${name} resaltado: la zona donde transcurre ${label}.`}
      >
        {tiles.map((tile) => (
          <image
            key={tile.key}
            href={tile.href}
            x={tile.x}
            y={tile.y}
            width={TILE}
            height={TILE}
          />
        ))}

        {/* Dim everything outside the region so the eye goes to one place. */}
        <path
          d={`M0 0 H${W} V${H} H0 Z M${x} ${y} h${w} v${h} h${-w} Z`}
          fillRule="evenodd"
          fill="#0a0612"
          opacity="0.55"
        />

        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill="none"
          stroke="#ff3d9a"
          strokeWidth="4"
          rx="6"
        />
      </svg>

      <figcaption className="mt-2 max-w-sm text-xs text-muted">
        {label} transcurre en <strong className="text-ink">{name}</strong>. El
        recuadro marca la zona, no un punto exacto. Las teselas del mapa y los
        datos de las regiones son de{" "}
        <a
          href="https://map.gtadb.org"
          rel="nofollow noopener"
          target="_blank"
          className="underline hover:text-ink"
        >
          gtadb.org
        </a>{" "}
        con licencia{" "}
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
