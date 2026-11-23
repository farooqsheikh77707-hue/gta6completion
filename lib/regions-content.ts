import data from "./regions-data.json";

/**
 * The regions of Leonida.
 *
 * This section exists because of a measurement: our mission pages carried
 * one image against competitors' thirty-odd, and the thing blocking us was
 * not access to pictures — we hold rights to 2,505 in-game photographs
 * under CC BY 4.0 — but having nowhere sensible to put them. Most missions
 * have no region recorded, so a per-mission gallery would have covered two
 * pages.
 *
 * Region pages fix that: they are image-led by nature, every photo on them
 * is genuinely about the subject, and both rival sites have a regions
 * section while we had none.
 *
 * Everything here is derived from the gtadb.org landmark data, so a region
 * only exists if that data names it and a landmark only appears if it has a
 * real name and a real photograph.
 */

export type RegionPhoto = {
  key: string;
  src: string;
  subject: string;
  district: string | null;
  kind: string | null;
  bytes: number;
};

export type Region = {
  slug: string;
  name: string;
  landmarksWithPhotos: number;
  photos: RegionPhoto[];
};

const RAW = data.regions as Record<string, Omit<Region, "slug">>;

export const REGION_ATTRIBUTION = data.attribution;

export function allRegions(): Region[] {
  return Object.entries(RAW)
    .map(([slug, r]) => ({ slug, ...r }))
    .sort((a, b) => b.landmarksWithPhotos - a.landmarksWithPhotos);
}

export function findRegion(slug: string): Region | null {
  const r = RAW[slug];
  return r ? { slug, ...r } : null;
}

/**
 * A region page earns indexing once it has enough to be worth reading: more
 * than one photograph, and a named landmark count that is not trivial. A
 * page with a single picture and nothing else is the thin page the rest of
 * the site's gates exist to keep out.
 */
export function regionIsIndexable(region: Region): boolean {
  return region.photos.length >= 2 && region.landmarksWithPhotos >= 3;
}

/** Match a free-text region string from content onto a region page. */
export function regionSlugFor(name: string): string | null {
  const wanted = name.trim().toLowerCase();

  for (const [slug, r] of Object.entries(RAW)) {
    if (r.name.toLowerCase() === wanted) return slug;
  }
  // "Hamlet Correctional" should find "Hamlet".
  for (const [slug, r] of Object.entries(RAW)) {
    const n = r.name.toLowerCase();
    if (n.length >= 4 && wanted.includes(n)) return slug;
  }
  return null;
}
