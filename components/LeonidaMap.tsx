"use client";

import "leaflet/dist/leaflet.css";

import type { Map as LeafletMap } from "leaflet";
import { useEffect, useRef, useState } from "react";

import boxes from "@/lib/region-boxes.json";
import regionsData from "@/lib/regions-data.json";

/**
 * The map of Leonida.
 *
 * Base tiles come from the gtadb.org project and are licensed CC BY 4.0. They
 * are **self-hosted** under /public/map-tiles rather than hotlinked from
 * raw.githubusercontent.com, which is what the rival sites do: GitHub asks
 * people not to use raw as a CDN, and a repository rename would blank the map
 * with no warning. CC BY permits redistribution, so copying them is both
 * allowed and more reliable. Attribution is required and is rendered in the
 * map's own attribution control, where a reader can actually see it.
 *
 * Geometry. The pyramid is a plain XYZ scheme, origin top-left, named
 * `{z},{y},{x}.jpg`. Zoom 0 is a 3×4 grid of 256px tiles, so the map is
 * 768×1024 units in CRS.Simple, and each level doubles. Only z0–z4 are
 * shipped: z5 and z6 would add tens of thousands of files for detail the
 * tracker does not need.
 *
 * Higher zooms drop the outermost tiles, so a few edge tiles 404. That is
 * expected; Leaflet leaves them blank rather than failing.
 */

const TILE_SIZE = 256;
const GRID_W = 3;
const GRID_H = 4;
const MAX_ZOOM = 4;

const WIDTH = GRID_W * TILE_SIZE; // 768
const HEIGHT = GRID_H * TILE_SIZE; // 1024

/**
 * Region zones drawn over the tiles.
 *
 * The map used to be the island and nothing else: you could pan and zoom it,
 * and it told you nothing. The rival Chinese atlas marks every collectible by
 * category, which we cannot match because no item in our content has a
 * location yet — the marker pipeline exists and is empty.
 *
 * What we do have is real geography: 28 region boxes derived from the gtadb
 * landmark coordinates, several thousand landmarks between them. Its own data
 * note is the constraint to respect — "these are areas, never precise points"
 * — so they are drawn as zones you can click into, not as pins pretending to
 * mark a spot.
 *
 * This is also deliberately not the earlier region map, which drew one small
 * outlined square over the whole state at zoom 0 and was removed for being
 * useless. The difference is that these are all of the regions at once, named,
 * clickable, and on a map you can zoom into.
 */
type Box = { landmarks: number; x1: number; x2: number; y1: number; y2: number };

const REGION_BOXES = boxes.regions as Record<string, Box>;
const REGION_PAGES = new Set(Object.keys(regionsData.regions));

/** Our region pages are slugs; the boxes are keyed by display name. */
function regionSlug(name: string): string | null {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return REGION_PAGES.has(slug) ? slug : null;
}

export function LeonidaMap() {
  const holder = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const [showRegions, setShowRegions] = useState(true);
  const layer = useRef<unknown>(null);

  useEffect(() => {
    const node = holder.current;
    if (!node || map.current) return;

    let cancelled = false;

    // Imported here rather than at module scope: Leaflet touches `window` as
    // it loads, so it must not run while the page is being prerendered.
    void import("leaflet").then((L) => {
      if (cancelled || !holder.current || map.current) return;

      // CRS.Simple puts pixel (0,0) top-left and flips y, which matches the
      // tile naming. The south-west corner is therefore negative.
      const bounds = L.latLngBounds(
        L.latLng(-HEIGHT, 0),
        L.latLng(0, WIDTH),
      );

      const instance = L.map(holder.current, {
        crs: L.CRS.Simple,
        minZoom: 0,
        maxZoom: MAX_ZOOM,
        maxBounds: bounds,
        maxBoundsViscosity: 0.9,
        attributionControl: true,
        zoomControl: true,
      });

      instance.fitBounds(bounds);

      L.tileLayer("/map-tiles/{z}/{z},{y},{x}.jpg", {
        tileSize: TILE_SIZE,
        minZoom: 0,
        maxZoom: MAX_ZOOM,
        noWrap: true,
        bounds,
        // Required by CC BY: credit, a link to the source, and a note that we
        // changed something (we ship a subset of zoom levels).
        attribution:
          'Map tiles by <a href="https://map.gtadb.org" rel="noopener">gtadb.org</a> and contributors, ' +
          '<a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener license">CC BY 4.0</a> — zoom levels 0–4 only',
      }).addTo(instance);

      /*
       * One rectangle per region, labelled, with a tooltip that stays on the
       * map so the atlas reads as an atlas rather than as a blank island.
       * Regions with a page of their own get a link; the rest still get their
       * name and landmark count, which is more than they had.
       */
      const zones = L.layerGroup();
      const entries = Object.entries(REGION_BOXES).sort(
        (a, b) => b[1].landmarks - a[1].landmarks,
      );

      for (const [name, box] of entries) {
        // Boxes are normalised 0-1 against the landmark extent; the tile space
        // is 768x1024 with y negative downward under CRS.Simple.
        const rect = L.rectangle(
          L.latLngBounds(
            L.latLng(-box.y2 * HEIGHT, box.x1 * WIDTH),
            L.latLng(-box.y1 * HEIGHT, box.x2 * WIDTH),
          ),
          {
            color: "#42D6CE",
            weight: 1,
            fillColor: "#42D6CE",
            fillOpacity: 0.06,
            interactive: true,
          },
        );

        const slug = regionSlug(name);
        const count = `${box.landmarks.toLocaleString("en-GB")} landmark${box.landmarks === 1 ? "" : "s"}`;
        rect.bindTooltip(name, {
          permanent: true,
          direction: "center",
          className: "atlas-zone-label",
        });
        rect.bindPopup(
          slug
            ? `<strong>${name}</strong><br>${count}<br><a href="/regions/${slug}">Open ${name} →</a>`
            : `<strong>${name}</strong><br>${count}<br><span>No region page yet.</span>`,
        );
        rect.on("mouseover", () => rect.setStyle({ fillOpacity: 0.18 }));
        rect.on("mouseout", () => rect.setStyle({ fillOpacity: 0.06 }));
        zones.addLayer(rect);
      }

      zones.addTo(instance);
      layer.current = zones;

      map.current = instance;
    });

    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  /* Toggling is separate from building, so flipping it does not rebuild the map. */
  useEffect(() => {
    const instance = map.current;
    const zones = layer.current as { addTo: (m: LeafletMap) => void } | null;
    if (!instance || !zones) return;

    if (showRegions) zones.addTo(instance);
    else instance.removeLayer(zones as never);
  }, [showRegions]);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <label className="row-tap flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={showRegions}
            onChange={(event) => setShowRegions(event.target.checked)}
            style={{ accentColor: "var(--accent)" }}
            className="size-4 cursor-pointer"
          />
          Show the {Object.keys(REGION_BOXES).length} regions
        </label>
        <span className="text-xs text-muted">
          Click a region to open it. Scroll or pinch to zoom.
        </span>
      </div>

      <div
        ref={holder}
        // A fixed height, because a Leaflet container with no height renders
        // nothing at all and looks like a broken page.
        className="h-[70vh] min-h-80 w-full overflow-hidden rounded-card border border-line bg-surface-2"
        role="application"
        aria-label="Map of Leonida"
      />

      {/* The honest limit, stated where someone is looking at the thing it
          applies to rather than buried in a methodology page. */}
      <p className="mt-2 text-xs text-muted">
        Region areas are derived from landmark coordinates, so they show roughly
        where a region sits — they are areas, not exact outlines. Individual
        collectibles are not plotted: we do not publish a location we cannot
        source.
      </p>
    </div>
  );
}
