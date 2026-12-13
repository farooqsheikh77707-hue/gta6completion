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

/**
 * Photos of specific buildings, keyed by our own id rather than by region.
 *
 * Preferred over a region photo wherever one exists, because a picture of
 * the actual shop a step sends you to is worth more than a picture of the
 * county it is in.
 */
const PLACES = manifest.places as Record<string, Photo>;

/**
 * Districts with no photo of their own, mapped to the region that stands in.
 *
 * Most of our Vice City missions are tagged with a district — Crosstown,
 * Stockyard, Tequesta — and the photo set is keyed by region, so forty-five of
 * a hundred and one mission pages had a photo and the rest had nothing. The
 * district photographs do exist in the source set, but its data endpoint
 * refuses automated clients, so until that is solved the parent region is the
 * honest stand-in: the caption already says a non-exact photo shows the area
 * rather than the spot, and a picture of Vice City under a Crosstown mission
 * is true, just less specific than we would like.
 *
 * Deliberately incomplete. Three districts our missions use — Waxman Island,
 * Peacock Estates and Washington Island — are left out, because the sources we
 * read disagree about which region they belong to.
 */
const DISTRICTS = (manifest.districts ?? {}) as Record<string, string>;

/**
 * Spanish for the generic landmark subjects in the photo sets.
 *
 * The subjects come from gtadb.org's landmark names, in English. Named places
 * (shops, bars, malls, towns) stay as written; only the generic words are
 * translated, and a name beside a generic word keeps the name. A subject with
 * no entry here is a name and comes back unchanged. The trailing "?" on some
 * subjects is the source's own doubt and is kept.
 */
const SUBJECTS: Readonly<Record<string, string>> = {
  Footbridge: "Pasarela peatonal",
  "Xero Gas Station": "Gasolinera Xero",
  "Arrow Gas Station": "Gasolinera Arrow",
  "Guard Booth": "Garita de vigilancia",
  "Train Bridge": "Puente del tren",
  Bridge: "Puente",
  "Liquor Store": "Licorería",
  Park: "Parque",
  "Water Tower": "Depósito de agua",
  Warehouse: "Almacén",
  "Office Building": "Edificio de oficinas",
  "Brian's Marina Boat Racks": "Estantes para barcos de Brian's Marina",
  '"House B"': '"Casa B"',
  "24/7 Supermarket": "Supermercado 24/7",
  "Grassrivers Visitor Center": "Centro de visitantes de Grassrivers",
  "Tennis Court": "Pista de tenis",
  Pool: "Piscina",
  "Starlet Motel Sign": "Cartel del Starlet Motel",
  "Outdoor Movie Screen?": "¿Pantalla de cine al aire libre?",
  Marina: "Puerto deportivo",
  "Giant Fish Building": "Edificio del pez gigante",
  Hangars: "Hangares",
  "Electric Substation": "Subestación eléctrica",
  "Construction Site": "Obra",
  "Fire Danger Sign": "Cartel de peligro de incendio",
  Intersection: "Cruce",
  "Tunnel Entrance": "Entrada del túnel",
  "Hamlet Correctional watchtower":
    "Torre de vigilancia de Hamlet Correctional",
  "Brian's Marina Workshop": "Taller de Brian's Marina",
};

/** Generic district labels in the photo set; real district names stay. */
const DISTRICT_NAMES: Readonly<Record<string, string>> = {
  Prison: "Prisión",
};

/** The Spanish caption for a landmark subject, or the name as it is. */
export function landmarkSubject(subject: string): string {
  return SUBJECTS[subject] ?? subject;
}

/** The Spanish for a generic district label, or the district name as it is. */
export function landmarkDistrict(district: string): string {
  return DISTRICT_NAMES[district] ?? district;
}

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

  // Last resort: a district falls back to the region that contains it.
  for (const [district, parent] of Object.entries(DISTRICTS)) {
    if (district.toLowerCase() === wanted) return PHOTOS[parent] ?? null;
  }
  return null;
}

export function LandmarkPhoto({
  region,
  place,
  context,
  priority = false,
}: {
  region?: string | null;
  /** A specific building, which beats the region photo when given. */
  place?: string | null;
  /**
   * What happens there, as the end of a Spanish clause after "donde":
   * "transcurre Gone Fishing", "buscar cartas en las tiendas". The caption
   * reads "Es el lugar donde {context}.", so it connects picture to subject.
   */
  context: string;
  priority?: boolean;
}) {
  const exact = place ? (PLACES[place] ?? null) : null;
  const photo = exact ?? (region ? lookup(region) : null);
  if (!photo) return null;

  /*
   * A picture of the actual building and a picture of the surrounding county
   * are different claims, so they get different wording. Saying "the area
   * where Gear Up takes place" under a photograph of the shop front
   * undersells it; saying "where Gear Up takes place" under a random street
   * in the right county would oversell it.
   */
  const isExact = exact !== null;

  const subject = landmarkSubject(photo.subject);
  const where = photo.district
    ? `${subject}, ${landmarkDistrict(photo.district)}`
    : subject;

  return (
    <figure className="mt-6">
      <Image
        src={photo.src}
        alt={
          isExact
            ? `${where}, en ${photo.region}, GTA 6: el lugar donde ${context}.`
            : `${where}, en ${photo.region}, GTA 6: la zona donde ${context}.`
        }
        width={1120}
        height={630}
        sizes="(max-width: 768px) 100vw, 768px"
        priority={priority}
        className="w-full rounded-card border border-line"
      />
      <figcaption className="mt-2 text-xs text-muted">
        <strong className="text-ink">{where}</strong>, en {photo.region}.{" "}
        {isExact
          ? `Es el lugar donde ${context}.`
          : `La foto muestra la zona donde ${context}, no el punto exacto.`}{" "}
        Foto del juego de{" "}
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
