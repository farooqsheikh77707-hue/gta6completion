"use client";

import "leaflet/dist/leaflet.css";

import type {
  CircleMarker,
  LayerGroup,
  Map as LeafletMap,
} from "leaflet";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { clusterPoints } from "@/lib/cluster";
import { formatCount } from "@/lib/locale";
import { matchBoxedRegion, regionBox } from "@/lib/map-areas";
import { PATHS, PENDING_PATHS } from "@/lib/paths";
import boxes from "@/lib/region-boxes.json";
import regionsData from "@/lib/regions-data.json";
import {
  fill,
  mapCategoryLabel,
  mapStatusLabel,
  mapTypeLabel,
  ui,
} from "@/lib/ui";

const COPY = ui.map;

/**
 * The map of Leonida, with the landmarks on it.
 *
 * It used to be the island and nothing else — pan and zoom over a tile set,
 * no markers, because no item in our content had a coordinate. The rival
 * atlases mark thousands of places and that is the whole reason anyone opens
 * a map.
 *
 * What changed: the gtadb project publishes its landmark dataset in the same
 * repository as the tiles we already host, under the same CC BY 4.0 licence,
 * and its LICENSE-DATA says so explicitly for data as well as images. So the
 * markers are 4,102 real coordinates rather than an estimate, and
 * scripts/build-landmarks.ts turns the raw file into what this component
 * fetches.
 *
 * Base tiles come from the same project and are self-hosted under
 * /public/map-tiles rather than hotlinked, which is both what CC BY permits
 * and what their readme asks for.
 *
 * Geometry. A plain XYZ pyramid, origin top-left, named `{z},{y},{x}.jpg`.
 * Zoom 0 is a 3x4 grid of 256px tiles, so the world is 768x1024 units in
 * CRS.Simple and each level doubles. Only z0-z4 are shipped. Marker
 * coordinates arrive normalised 0-1 with y from the top, the same space as
 * the region boxes, so both overlays agree.
 *
 * Two deliberate differences from the rival maps:
 *
 * Markers carrying a doubt say so. 518 of these records are tagged
 * unconfirmed, demolished, closed or under construction in the source. A map
 * that sends somebody to a demolished building is worse than one that admits
 * the uncertainty, so the doubt rides on the marker and on the popup instead
 * of being filtered away silently.
 *
 * And the default view is the curated categories, not everything. Four
 * thousand dots is a texture, not a map.
 */

const TILE_SIZE = 256;
const GRID_W = 3;
const GRID_H = 4;
const MAX_ZOOM = 4;

/** Zoom levels below this group their markers. */
const CLUSTER_UNTIL = 3;
/** Below this many markers there is nothing to untangle. */
const CLUSTER_MIN = 60;

const WIDTH = GRID_W * TILE_SIZE;
const HEIGHT = GRID_H * TILE_SIZE;

type Point = {
  id: string;
  name: string | null;
  district: string | null;
  region: string | null;
  x: number;
  y: number;
  categories: string[];
  types: string[];
  status: string[];
};

type Dataset = {
  attribution: string;
  licence: string;
  categories: Record<string, number>;
  types: Record<string, number>;
  points: Point[];
};

type Box = { landmarks: number; x1: number; x2: number; y1: number; y2: number };

const REGION_BOXES = boxes.regions as Record<string, Box>;
const REGION_PAGES = new Set(Object.keys(regionsData.regions));

function regionSlug(name: string): string | null {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return REGION_PAGES.has(slug) ? slug : null;
}

/*
 * The legend's labels now come from the dictionary.
 *
 * What was here title-cased the dataset's own key -- "gas" became "Gas" -- so
 * all 74 entries of the legend were English, in a language the source never
 * wrote down. `mapCategoryLabel` and `mapTypeLabel` keep the title-casing as
 * their fallback, because the dataset is fetched at runtime and can carry a
 * key that did not exist when the dictionary was written.
 */

/**
 * Categories named in `?show=`, lower-cased and de-duplicated.
 *
 * Kept outside the component so it can be tested without a browser, and so
 * the parsing rules are in one readable place: comma-separated, whitespace
 * ignored, and anything that is not a real category in the dataset is
 * dropped rather than producing an empty map.
 */
export function parseShowParam(
  raw: string | null,
  known: readonly string[],
): string[] {
  if (raw === null) return [];

  const valid = new Set(known);
  const wanted = raw
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part !== "");

  return [...new Set(wanted)].filter((part) => valid.has(part));
}

export function LeonidaMap() {
  const holder = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const zoneLayer = useRef<LayerGroup | null>(null);
  const markerLayer = useRef<LayerGroup | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);

  const [data, setData] = useState<Dataset | null>(null);
  const [failed, setFailed] = useState(false);
  const [showRegions, setShowRegions] = useState(true);
  const [active, setActive] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  /** Drives clustering. Zoomed out, individual dots are a texture. */
  const [zoom, setZoom] = useState(0);
  /** Mobile only: the filter sheet. Desktop keeps the sidebar open. */
  const [sheetOpen, setSheetOpen] = useState(false);
  /**
   * True once Leaflet has loaded and the instance exists.
   *
   * The map is built inside a dynamic import, so an effect that wants to move
   * the view cannot assume `map.current` is there yet. The other effects lean
   * on `data` arriving as a rough proxy for that; this one needs to be right,
   * because a missed `?area=` leaves somebody looking at the whole island
   * wondering what the link did.
   */
  const [ready, setReady] = useState(false);

  /*
   * `?show=guns,safehouse` opens the map on those categories alone.
   *
   * Added so the homepage can offer "gun shops" and "safehouses" as real
   * entry points rather than dropping everyone on the default view and
   * leaving them to find the filter panel. It also makes a filtered map
   * shareable, which the panel on its own never was.
   *
   * Read through the hook rather than from `window.location` so that
   * navigating between two filtered links updates the map instead of keeping
   * whichever one mounted first.
   */
  const searchParams = useSearchParams();
  const showParam = searchParams.get("show");

  /*
   * `?area=Ambrosia` opens the map framed on that region.
   *
   * Added for the standout vehicles: each one carries a reported area, and
   * "Ambrosia" means nothing to somebody who has not played forty hours. The
   * link turns the name into a place. Matched against the 28 regions that
   * have a rectangle and ignored otherwise, so a hand-edited URL cannot send
   * the map somewhere that does not exist.
   */
  const areaParam = matchBoxedRegion(searchParams.get("area"));

  /* Fetched rather than bundled: 564KB of JSON, 68KB once compressed, which
     is not something to put in front of the rest of the site's first paint. */
  useEffect(() => {
    let cancelled = false;
    fetch("/data/landmarks.json")
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then((json: Dataset) => {
        if (cancelled) return;
        setData(json);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /*
   * Which filters start on: whatever `?show=` asked for, or the default view.
   *
   * The default is the named categories plus notable landmarks — about 240
   * markers, which is a map you can read. The descriptive types are the bulk
   * of the set ("residential" alone is 344) and stay off until asked for,
   * because four thousand dots is a texture, not a map.
   *
   * Only re-runs when the data arrives or the link changes, so it cannot
   * stamp on filters the visitor has toggled by hand. The state is set in a
   * microtask rather than in the effect body, which is how ProgressProvider
   * and useCardProgress avoid the cascading render the lint rules reject.
   */
  useEffect(() => {
    if (!data) return;
    let cancelled = false;

    void Promise.resolve().then(() => {
      if (cancelled) return;

      const requested = parseShowParam(showParam, Object.keys(data.categories));

      setActive(
        requested.length > 0
          ? new Set(requested.map((key) => `c:${key}`))
          : new Set([
              ...Object.keys(data.categories).map((key) => `c:${key}`),
              "t:landmark",
            ]),
      );
    });

    return () => {
      cancelled = true;
    };
  }, [data, showParam]);

  /* Build the map once. */
  useEffect(() => {
    const node = holder.current;
    if (!node || map.current) return;
    let cancelled = false;

    void import("leaflet").then((L) => {
      if (cancelled || !holder.current || map.current) return;
      leaflet.current = L;

      const bounds = L.latLngBounds(L.latLng(-HEIGHT, 0), L.latLng(0, WIDTH));
      const instance = L.map(holder.current, {
        crs: L.CRS.Simple,
        minZoom: 0,
        maxZoom: MAX_ZOOM,
        maxBounds: bounds,
        maxBoundsViscosity: 0.9,
        attributionControl: true,
        zoomControl: true,
        // Canvas, because four thousand vector markers in SVG is not viable.
        preferCanvas: true,
      });
      instance.fitBounds(bounds);

      L.tileLayer("/map-tiles/{z}/{z},{y},{x}.jpg", {
        tileSize: TILE_SIZE,
        minZoom: 0,
        maxZoom: MAX_ZOOM,
        noWrap: true,
        bounds,
        attribution:
          'Tiles and landmark data by <a href="https://map.gtadb.org" rel="noopener">gtadb.org</a> and contributors, ' +
          '<a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener license">CC BY 4.0</a> — zoom levels 0–4 only',
      }).addTo(instance);

      const zones = L.layerGroup();
      for (const [name, box] of Object.entries(REGION_BOXES).sort(
        (a, b) => b[1].landmarks - a[1].landmarks,
      )) {
        const rect = L.rectangle(
          L.latLngBounds(
            L.latLng(-box.y2 * HEIGHT, box.x1 * WIDTH),
            L.latLng(-box.y1 * HEIGHT, box.x2 * WIDTH),
          ),
          {
            // Literal hex, not var(--accent-2): Leaflet hands these to a
            // canvas context, which resolves no CSS variables. The contrast
            // test asserts they match the tokens.
            color: "#86b8a8",
            weight: 1,
            fillColor: "#86b8a8",
            fillOpacity: 0.05,
            interactive: false,
          },
        );
        rect.bindTooltip(name, {
          permanent: true,
          direction: "center",
          className: "atlas-zone-label",
        });
        zones.addLayer(rect);
      }
      zones.addTo(instance);
      zoneLayer.current = zones;

      markerLayer.current = L.layerGroup().addTo(instance);
      instance.on("zoomend", () => setZoom(instance.getZoom()));
      setZoom(instance.getZoom());
      map.current = instance;
      setReady(true);
    });

    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      zoneLayer.current = null;
      markerLayer.current = null;
      setReady(false);
    };
  }, []);

  /*
   * Frame the map on `?area=`, once there is a map to frame.
   *
   * Re-runs when the link changes so that moving between two area links
   * moves the view, rather than the first one winning — the same reason
   * `?show=` is read through the hook instead of from window.location.
   */
  useEffect(() => {
    const instance = map.current;
    const L = leaflet.current;
    if (!ready || !instance || !L || areaParam === null) return;

    const box = regionBox(areaParam);
    if (!box) return;

    instance.fitBounds(
      L.latLngBounds(
        L.latLng(-box.y2 * HEIGHT, box.x1 * WIDTH),
        L.latLng(-box.y1 * HEIGHT, box.x2 * WIDTH),
      ),
      // Room around the edge, so the region is not flush against the frame
      // and its neighbours stay visible for orientation.
      { padding: [24, 24] },
    );
  }, [ready, areaParam]);

  /* Region overlay toggle, separate so it does not rebuild the map. */
  useEffect(() => {
    const instance = map.current;
    const zones = zoneLayer.current;
    if (!instance || !zones) return;
    if (showRegions) zones.addTo(instance);
    else instance.removeLayer(zones);
  }, [showRegions, data]);

  const visible = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    return data.points.filter((p) => {
      const keyed =
        p.categories.some((c) => active.has(`c:${c}`)) ||
        p.types.some((t) => active.has(`t:${t}`));
      if (!keyed) return false;
      if (!term) return true;
      return (
        (p.name ?? "").toLowerCase().includes(term) ||
        (p.district ?? "").toLowerCase().includes(term) ||
        (p.region ?? "").toLowerCase().includes(term)
      );
    });
  }, [data, active, search]);

  /*
   * Redraw whenever the filter, the search or the zoom changes.
   *
   * Below CLUSTER_UNTIL the markers are grouped into grid cells and drawn as
   * one numbered bubble each. Four thousand four-pixel dots on a 768px map is
   * a texture that tells you nothing, and it is what the rival atlas does;
   * the brief asks for clustering at low zoom for exactly this reason.
   *
   * Hand-rolled rather than pulling in leaflet.markercluster: the cell size is
   * four lines of arithmetic, and the library is 30KB plus a stylesheet to
   * reconcile with the palette.
   */
  useEffect(() => {
    const L = leaflet.current;
    const layer = markerLayer.current;
    if (!L || !layer) return;

    layer.clearLayers();

    if (zoom < CLUSTER_UNTIL && visible.length > CLUSTER_MIN) {
      for (const group of clusterPoints(visible, zoom, WIDTH)) {
        const at = L.latLng(-group.y * HEIGHT, group.x * WIDTH);

        // A lone point in its own cell stays a dot: a bubble reading "1" is
        // a worse marker than the marker it replaced.
        if (group.count === 1) {
          layer.addLayer(
            L.circleMarker(at, {
              radius: 4,
              weight: 1,
              color: "#e3a84a",
              fillColor: "#e3a84a",
              fillOpacity: 0.85,
            }),
          );
          continue;
        }

        const size = group.count > 500 ? 44 : group.count > 100 ? 38 : 32;
        const marker = L.marker(at, {
          icon: L.divIcon({
            className: "atlas-cluster",
            html: `<span>${group.count > 999 ? "999+" : group.count}</span>`,
            iconSize: [size, size],
          }),
          keyboard: false,
        });

        marker.bindTooltip(
          fill(COPY.clusterTooltip, { count: formatCount(group.count) }),
        );
        marker.on("click", () => {
          map.current?.setView(at, zoom + 1);
        });

        layer.addLayer(marker);
      }

      return;
    }

    for (const p of visible) {
      const doubted = p.status.length > 0;
      const marker: CircleMarker = L.circleMarker(
        L.latLng(-p.y * HEIGHT, p.x * WIDTH),
        {
          radius: 4,
          weight: doubted ? 1.5 : 1,
          color: doubted ? "#e8d479" : "#e3a84a",
          fillColor: doubted ? "#e8d479" : "#e3a84a",
          fillOpacity: doubted ? 0.25 : 0.85,
          // A dashed outline so the doubt survives being read in greyscale.
          dashArray: doubted ? "2 2" : undefined,
        },
      );

      const where = [p.district, p.region].filter(Boolean).join(", ");
      const slug = p.region ? regionSlug(p.region) : null;
      const tags = [
        ...p.categories.map(mapCategoryLabel),
        ...p.types.map(mapTypeLabel),
      ];

      marker.bindPopup(
        [
          `<strong>${escapeHtml(p.name ?? COPY.unnamed)}</strong>`,
          where ? `<br>${escapeHtml(where)}` : "",
          tags.length ? `<br><span>${escapeHtml(tags.join(" · "))}</span>` : "",
          /*
           * The doubt, in words rather than only as a hollow ring. The
           * statuses are dataset keys too -- "may-not-exist" printed raw --
           * so they go through the dictionary and come out lower-case,
           * because they read inside a sentence.
           */
          doubted
            ? `<br><span>${escapeHtml(
                fill(COPY.recordedAs, {
                  status: p.status.map(mapStatusLabel).join(", "),
                }),
              )}</span>`
            : "",
          slug
            ? `<br><a href="${PENDING_PATHS.regions}/${slug}">${escapeHtml(
                fill(COPY.openRegion, { name: p.region as string }),
              )}</a>`
            : "",
        ].join(""),
      );

      layer.addLayer(marker);
    }
  }, [visible, zoom]);

  const toggle = useCallback((key: string) => {
    setActive((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  /**
   * Show one category and nothing else.
   *
   * The rival map puts this on right-click, where nobody finds it and a
   * touchscreen cannot reach it at all. Here it is the category's own name,
   * as a button, so it works on a phone and shows up in the tab order.
   */
  const only = useCallback((key: string) => {
    setActive((previous) =>
      previous.size === 1 && previous.has(key) ? new Set() : new Set([key]),
    );
  }, []);

  const allKeys = useMemo(() => {
    if (!data) return [] as string[];
    return [
      ...Object.keys(data.categories).map((k) => `c:${k}`),
      ...Object.keys(data.types).map((k) => `t:${k}`),
    ];
  }, [data]);

  const doubted = useMemo(
    () => visible.filter((p) => p.status.length > 0).length,
    [visible],
  );

  /*
   * The largest descriptive type, for the sentence explaining why these start
   * switched off. It was written as the literal "residential ... is 344
   * markers", which is a claim about a dataset that a rebuild can change
   * without anything failing. Today it resolves to the same pair.
   */
  const biggestType = useMemo(() => {
    const entries = Object.entries(data?.types ?? {});
    if (entries.length === 0) return { key: "", count: 0 };
    const [key, count] = entries.reduce((best, entry) =>
      entry[1] > best[1] ? entry : best,
    );
    return { key, count };
  }, [data]);

  /* The controls, shared by the desktop sidebar and the mobile sheet. */
  const controls = (
    <>
      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={COPY.searchPlaceholder}
        aria-label={COPY.searchLabel}
        /* 16px minimum, or iOS Safari zooms the whole page on focus. */
        className="row-tap w-full rounded border border-line-strong bg-surface px-2.5 text-[16px]"
      />

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <label className="row-tap flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={showRegions}
            onChange={(event) => setShowRegions(event.target.checked)}
            style={{ accentColor: "var(--accent)" }}
            className="size-4 cursor-pointer"
          />
          {COPY.regions}
        </label>
        <button
          type="button"
          onClick={() => setActive(new Set(allKeys))}
          className="row-tap rounded border border-line px-2.5 text-xs text-muted transition-colors hover:text-ink"
        >
          {COPY.showAll}
        </button>
        <button
          type="button"
          onClick={() => setActive(new Set())}
          className="row-tap rounded border border-line px-2.5 text-xs text-muted transition-colors hover:text-ink"
        >
          {COPY.hideAll}
        </button>
      </div>

      {data ? (
        <>
          {/*
            One sentence from the dictionary rather than four JSX fragments.
            The <strong> went with them: it bolded whichever number happened
            to come first in English, and the Spanish puts them in the same
            order but cannot promise that of the next language.
          */}
          <p className="mt-3 text-xs text-muted" aria-live="polite">
            {fill(COPY.showingOf, {
              shown: formatCount(visible.length),
              total: formatCount(data.points.length),
            })}
            {doubted > 0
              ? fill(COPY.showingDoubted, { count: formatCount(doubted) })
              : null}
          </p>

          <div className="mt-4">
            <h2 className="text-sm font-semibold">
              {fill(COPY.placesHeading, {
                count: formatCount(Object.keys(data.categories).length),
              })}
            </h2>
            <p className="mt-0.5 text-xs text-muted">{COPY.placesHint}</p>
            <Legend
              counts={data.categories}
              prefix="c"
              labelFor={mapCategoryLabel}
              active={active}
              onToggle={toggle}
              onOnly={only}
            />
          </div>

          <div className="mt-4">
            <h2 className="text-sm font-semibold">
              {fill(COPY.typesHeading, {
                count: formatCount(Object.keys(data.types).length),
              })}
            </h2>
            {/* The example and its size are read off the dataset. The
                sentence used to name "residential" and claim 344 as a
                literal, which is a number in prose that nothing recomputes
                when the dataset is rebuilt. */}
            <p className="mt-0.5 text-xs text-muted">
              {fill(COPY.typesHint, {
                example: mapTypeLabel(biggestType.key),
                count: formatCount(biggestType.count),
              })}
            </p>
            <Legend
              counts={data.types}
              prefix="t"
              labelFor={mapTypeLabel}
              active={active}
              onToggle={toggle}
              onOnly={only}
            />
          </div>
        </>
      ) : (
        !failed && (
          <p className="mt-3 text-sm text-muted">{COPY.loadingLandmarks}</p>
        )
      )}
    </>
  );

  return (
    <div>
      {/*
        Map first.

        This page used to be a heading, two paragraphs, a 70vh map and then
        the filters underneath, which meant choosing what to show required
        scrolling away from the thing you were changing. The brief asks for a
        map-first workspace, and on desktop the map now takes the width that
        is left after a 20rem sidebar — about three quarters, which is the
        range it specifies.
      */}
      <div className="md:flex md:items-start md:gap-4">
        <aside className="hidden w-80 shrink-0 md:block">
          <div className="max-h-[calc(100dvh-9rem)] overflow-y-auto rounded-card border border-line bg-surface p-4">
            {controls}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Says why the map opened here rather than on the whole island,
              and offers the way back out. Without it an area link looks
              like a map that failed to zoom out. */}
          {areaParam !== null ? (
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-card border border-accent/40 bg-surface-2 px-3 py-2 text-sm">
              <span className="text-ink">
                {COPY.framedOn}{" "}
                <span className="font-semibold">{areaParam}</span>
              </span>
              <a
                href={PATHS.map}
                className="text-accent hover:underline"
              >
                {COPY.showAllLeonida}
              </a>
            </div>
          ) : null}

          <div
            ref={holder}
            /* Taller than it was, and sized against the viewport rather than
               a fixed height, so a laptop and a desktop both fill the space
               they have. */
            className="h-[70vh] min-h-80 w-full overflow-hidden rounded-card border border-line bg-surface-2 md:h-[calc(100dvh-9rem)]"
            role="application"
            aria-label={COPY.appLabel}
          />

          {failed ? (
            <p className="mt-2 text-sm text-muted">{COPY.failed}</p>
          ) : null}

          {/* Mobile: the control that opens the sheet. Kept under the map so
              a thumb reaches it without covering the map while scrolling. */}
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="row-tap mt-3 flex w-full items-center justify-center gap-2 rounded border border-line-strong bg-surface px-3 text-sm font-medium text-ink md:hidden"
          >
            {COPY.filtersAndSearch}
            {data ? (
              <span className="text-muted">
                {fill(COPY.shownCount, {
                  count: formatCount(visible.length),
                })}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {/*
        The mobile sheet.

        Anchored above the bottom navigation rather than to the bottom of the
        screen, because the bar is fixed there and would sit on top of the
        close button. It is a sheet without a drag handle: resizing by gesture
        needs pointer-event plumbing that would be the largest thing in this
        file, and a scrollable panel with a close button does the same job.
      */}
      {sheetOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label={COPY.closeFilters}
            onClick={() => setSheetOpen(false)}
            className="absolute inset-0 bg-bg/70"
          />
          <div className="absolute inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] max-h-[70dvh] overflow-y-auto rounded-t-card border-t border-line bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display font-semibold">{COPY.filters}</h2>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="row-tap rounded border border-line-strong px-3 text-sm text-ink"
              >
                {COPY.done}
              </button>
            </div>
            {controls}
          </div>
        </div>
      ) : null}

      <p className="mt-4 text-xs text-muted">
        {COPY.credit}{" "}
        <a
          href="https://map.gtadb.org"
          rel="nofollow noopener"
          target="_blank"
          className="underline hover:text-ink"
        >
          gtadb.org
        </a>{" "}
        {COPY.creditMiddle}{" "}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          rel="noopener license"
          target="_blank"
          className="underline hover:text-ink"
        >
          CC BY 4.0
        </a>
        {COPY.creditTail}
      </p>
    </div>
  );
}

function Legend({
  counts,
  prefix,
  labelFor,
  active,
  onToggle,
  onOnly,
}: {
  counts: Record<string, number>;
  prefix: string;
  /*
   * Passed in rather than chosen from `prefix`, because the two lists draw
   * from different dictionaries: a key like `fence` or `supermarket` is in
   * both, and a lookup that guessed which one to use from a one-letter
   * prefix would be a silent wrong answer rather than a type error.
   */
  labelFor: (key: string) => string;
  active: Set<string>;
  onToggle: (key: string) => void;
  onOnly: (key: string) => void;
}) {
  return (
    <ul className="mt-2 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
      {Object.entries(counts).map(([key, count]) => {
        const id = `${prefix}:${key}`;
        const name = labelFor(key);
        return (
          <li
            key={id}
            className="row-tap flex items-center gap-2 rounded px-1 text-xs transition-colors hover:bg-surface-2"
          >
            <input
              type="checkbox"
              id={`legend-${id}`}
              checked={active.has(id)}
              onChange={() => onToggle(id)}
              aria-label={`${name} (${count})`}
              style={{ accentColor: "var(--accent)" }}
              className="size-3.5 shrink-0 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => onOnly(id)}
              title={fill(COPY.showOnly, { name })}
              className="min-w-0 flex-1 cursor-pointer truncate text-left text-ink hover:underline"
            >
              {name}
            </button>
            <span className="shrink-0 tabular-nums text-muted">{count}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Popups take an HTML string, so anything from the dataset is escaped. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
