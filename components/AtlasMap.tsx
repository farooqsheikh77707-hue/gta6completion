"use client";

import { useMemo, useState } from "react";

import { useProgress } from "@/components/ProgressProvider";
import { cx } from "@/lib/cx";
import {
  COORDINATE_SYSTEM,
  markerDisplay,
  regionCentroid,
  regionPoints,
  toPixels,
} from "@/lib/map";
import type { Dimensions, MapMarker, MapRegion } from "@/lib/map";

/**
 * The atlas.
 *
 * Rendered as SVG over abstract region shapes rather than through a tile
 * engine: with no base artwork approved and no verified coordinates, there is
 * nothing for a tile engine to do that SVG cannot. Everything is positioned
 * from normalised 0–1 coordinates, so swapping in a real base layer later is a
 * change of backdrop, not a change of data.
 */

const SIZE: Dimensions = { width: 1000, height: 1000 };

export function AtlasMap({
  regions,
  markers,
}: {
  regions: MapRegion[];
  markers: MapMarker[];
}) {
  const { checked, settings, toggle } = useProgress();
  const [showFound, setShowFound] = useState(true);
  const [selected, setSelected] = useState<MapMarker | null>(null);

  const visible = useMemo(
    () =>
      markers.filter((marker) => {
        if (!showFound && checked.has(marker.entityId)) return false;
        return true;
      }),
    [checked, markers, showFound],
  );

  const found = markers.filter((marker) => checked.has(marker.entityId)).length;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm">
        <span className="tabular-nums text-muted">
          {found} of {markers.length} markers found
        </span>
        <label className="row-tap flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={showFound}
            onChange={(event) => setShowFound(event.target.checked)}
            style={{ accentColor: "var(--accent)" }}
            className="size-4 cursor-pointer"
          />
          Show ones I&rsquo;ve found
        </label>
      </div>

      <figure className="overflow-hidden rounded-lg border border-line bg-surface">
        <svg
          viewBox={`0 0 ${SIZE.width} ${SIZE.height}`}
          role="img"
          aria-label="Schematic atlas of Leonida. The shapes are abstract and do not describe real in-game geography."
          className="block h-auto w-full"
        >
          <rect width={SIZE.width} height={SIZE.height} fill="var(--surface-2)" />

          {regions.map((region) => {
            const centre = toPixels(regionCentroid(region), SIZE);
            return (
              <g key={region.id}>
                <polygon
                  points={regionPoints(region, SIZE)}
                  fill="var(--surface)"
                  stroke="var(--border)"
                  strokeWidth={2}
                />
                <text
                  x={centre.x}
                  y={centre.y}
                  textAnchor="middle"
                  fontSize={18}
                  fill="var(--muted)"
                >
                  {region.name}
                </text>
              </g>
            );
          })}

          {visible.map((marker) => {
            const point = toPixels(marker.point, SIZE);
            const isFound = checked.has(marker.entityId);
            const display = markerDisplay(marker.accuracy);

            // An approximate location is drawn as an area, never a pin: a pin
            // would claim a precision we do not have.
            if (display === "area") {
              return (
                <circle
                  key={`${marker.entityId}-area`}
                  cx={point.x}
                  cy={point.y}
                  r={(marker.radius ?? 0.03) * SIZE.width}
                  fill="var(--accent)"
                  fillOpacity={isFound ? 0.1 : 0.22}
                  stroke="var(--accent)"
                  strokeDasharray="6 4"
                  strokeOpacity={0.5}
                />
              );
            }

            return (
              <circle
                key={marker.entityId}
                cx={point.x}
                cy={point.y}
                r={9}
                fill={isFound ? "var(--muted)" : "var(--accent)"}
                stroke="var(--bg)"
                strokeWidth={3}
                className="cursor-pointer"
                onClick={() => setSelected(marker)}
              />
            );
          })}
        </svg>

        <figcaption className="border-t border-line px-3 py-2 text-xs text-muted">
          Schematic. These shapes are our own abstract outlines, not a map of
          Leonida, and nothing here is traced from any other map. Positions use{" "}
          <code>{COORDINATE_SYSTEM}</code>.
        </figcaption>
      </figure>

      {selected ? (
        <div
          role="status"
          className="mt-4 rounded-lg border border-accent/40 bg-accent/5 p-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold">
              {selected.spoiler && settings.spoilers
                ? "Hidden by spoiler mode"
                : selected.name}
            </h2>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="row-tap rounded border border-line px-2.5 text-xs text-muted hover:text-ink"
            >
              Close
            </button>
          </div>
          <p className="mt-1 text-xs text-muted">
            Location accuracy: {selected.accuracy}
          </p>
          <button
            type="button"
            onClick={() => toggle(selected.entityId, selected.name)}
            className="row-tap mt-2 rounded bg-accent px-3 text-sm font-semibold text-bg"
          >
            {checked.has(selected.entityId) ? "Mark as not found" : "Mark as found"}
          </button>
        </div>
      ) : null}

      <MarkerList markers={visible} />
    </>
  );
}

/** The list is the mobile alternative, and works with no map at all. */
function MarkerList({ markers }: { markers: MapMarker[] }) {
  const { checked, toggle, settings } = useProgress();

  if (markers.length === 0) {
    return (
      <p className="mt-6 rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
        No markers are published yet. Locations appear here once someone has a
        verified position for them — we would rather show nothing than put a
        pin in the wrong place.
      </p>
    );
  }

  return (
    <ul className="mt-6 overflow-hidden rounded-lg border border-line bg-surface">
      {markers.map((marker) => {
        const isChecked = checked.has(marker.entityId);
        const hidden = marker.spoiler && settings.spoilers && !isChecked;

        return (
          <li key={`${marker.entityId}-row`} className="border-b border-line last:border-b-0">
            <label className="row-tap flex cursor-pointer items-center gap-3 px-3 py-2">
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggle(marker.entityId, marker.name)}
                style={{ accentColor: "var(--accent)" }}
                className="size-5 shrink-0 cursor-pointer"
              />
              <span className={cx("flex-1 text-sm", hidden && "text-muted italic")}>
                {hidden ? "Hidden by spoiler mode" : marker.name}
              </span>
              <span className="shrink-0 text-xs text-muted">
                {marker.accuracy}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
