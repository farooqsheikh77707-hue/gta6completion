"use client";

import "leaflet/dist/leaflet.css";

import type { Map as LeafletMap } from "leaflet";
import { useEffect, useRef } from "react";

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

export function LeonidaMap() {
  const holder = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);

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

      map.current = instance;
    });

    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  return (
    <div
      ref={holder}
      // A fixed height, because a Leaflet container with no height renders
      // nothing at all and looks like a broken page.
      className="h-[70vh] min-h-80 w-full overflow-hidden rounded-card border border-line bg-surface-2"
      role="application"
      aria-label="Map of Leonida"
    />
  );
}
