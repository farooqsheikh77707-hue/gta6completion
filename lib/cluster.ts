/**
 * Grid clustering for the atlas markers.
 *
 * Pulled out of components/LeonidaMap.tsx so the arithmetic can be tested.
 * The rendering around it needs a browser and a Leaflet instance; this does
 * not, and this is the half that can be quietly wrong — a cell size that does
 * not shrink with zoom produces a map that looks fine and never separates.
 *
 * Coordinates are the dataset's: 0-1 across the island, y from the top.
 */

export type Clusterable = { x: number; y: number };

export type Cluster<T extends Clusterable> = {
  /** Mean position of the members, so the bubble sits among them. */
  x: number;
  y: number;
  count: number;
  /** The single member, when there is only one. */
  only: T | null;
};

/**
 * Group points into cells roughly `cellPixels` wide on screen.
 *
 * The map doubles in width per zoom level, so a cell measured in 0-1 space
 * has to halve each time for the bubbles to stay the same size under the
 * finger. That is the whole trick, and getting it backwards gives you one
 * enormous cluster that never breaks apart.
 */
export function clusterPoints<T extends Clusterable>(
  points: readonly T[],
  zoom: number,
  worldWidth: number,
  cellPixels = 64,
): Cluster<T>[] {
  const cell = cellPixels / (worldWidth * 2 ** zoom);
  if (!Number.isFinite(cell) || cell <= 0) {
    // Degenerate input: one cluster per point beats dividing by zero.
    return points.map((p) => ({ x: p.x, y: p.y, count: 1, only: p }));
  }

  const cells = new Map<string, { x: number; y: number; count: number; first: T }>();

  for (const point of points) {
    const key = `${Math.floor(point.x / cell)}:${Math.floor(point.y / cell)}`;
    const found = cells.get(key);
    if (found) {
      found.x += point.x;
      found.y += point.y;
      found.count += 1;
    } else {
      cells.set(key, { x: point.x, y: point.y, count: 1, first: point });
    }
  }

  return [...cells.values()].map((group) => ({
    x: group.x / group.count,
    y: group.y / group.count,
    count: group.count,
    only: group.count === 1 ? group.first : null,
  }));
}
