/**
 * Our own icon set.
 *
 * Why this exists: the site shipped with zero images while every competitor
 * carries 32–43 per page. Most of theirs is Rockstar promotional art
 * re-hosted, which is a policy question we have not answered — but a large
 * share is just interface iconography, and that we can simply draw.
 * See docs/competitor-research/gap-analysis.md.
 *
 * Rules, so this stays cheap and consistent:
 *  - one 24×24 viewBox, `currentColor`, 1.6 stroke, no fills;
 *  - two or three elements each, because an icon at 20px cannot show more;
 *  - `aria-hidden`, always. These sit beside a text label that already names
 *    the thing, so an accessible name here would just be read twice.
 *
 * Deliberately a modest set that several categories share, rather than 25
 * bespoke glyphs. A reused clear icon beats a unique vague one, and three
 * near-identical "ball" icons help nobody.
 */

export type IconName =
  | "cards"
  | "signal"
  | "bird"
  | "waves"
  | "book"
  | "calm"
  | "shirt"
  | "box"
  | "spray"
  | "person"
  | "flag"
  | "target"
  | "drone"
  | "star"
  | "ball"
  | "music"
  | "gamepad"
  | "car"
  | "paw"
  | "shield"
  | "trophy"
  | "warning"
  | "map"
  | "list"
  | "home"
  | "search";

const PATHS: Record<IconName, React.ReactNode> = {
  /* Added for the mobile bottom bar, which needs a glyph per destination. */
  home: (
    <>
      <path d="M4 10.5 12 4l8 6.5" />
      <path d="M6 9.8V19h12V9.8" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m15.5 15.5 4 4" />
    </>
  ),
  cards: (
    <>
      <rect x="4" y="6" width="10" height="13" rx="1.5" />
      <path d="M8.5 4.5h8A1.5 1.5 0 0 1 18 6v10" />
    </>
  ),
  signal: (
    <>
      <path d="M12 20v-7" />
      <path d="M8.2 10.5a5 5 0 0 1 7.6 0M5.5 7.3a9 9 0 0 1 13 0" />
    </>
  ),
  bird: (
    <>
      <path d="M13 4a3 3 0 0 0-3 3c0 4-2 5-4 6 3 1 4 3 4 5h5" />
      <path d="M13.5 6.5h.01" />
    </>
  ),
  waves: (
    <>
      <path d="M3 9c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2" />
      <path d="M3 15c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2" />
    </>
  ),
  book: (
    <>
      <path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H18v14H6.5A1.5 1.5 0 0 0 5 19.5z" />
      <path d="M9 8h5" />
    </>
  ),
  calm: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 5v1.5M12 17.5V19M5 12h1.5M17.5 12H19" />
    </>
  ),
  shirt: (
    <>
      <path d="M9 4l3 2 3-2 4 2.5-1.5 3L16 9v10H8V9l-1.5.5L5 6.5z" />
    </>
  ),
  box: (
    <>
      <path d="M4 8.5 12 5l8 3.5v7L12 19l-8-3.5z" />
      <path d="M4 8.5 12 12l8-3.5M12 12v7" />
    </>
  ),
  spray: (
    <>
      <rect x="8" y="9" width="7" height="11" rx="1.5" />
      <path d="M10 9V6h3v3M18 6h.01M18 9h.01" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="3" />
      <path d="M6 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
    </>
  ),
  flag: (
    <>
      <path d="M7 20V4" />
      <path d="M7 5h10l-2 4 2 4H7" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  drone: (
    <>
      <rect x="9" y="9" width="6" height="6" rx="1.5" />
      <path d="M9 9 5.5 5.5M15 9l3.5-3.5M9 15l-3.5 3.5M15 15l3.5 3.5" />
    </>
  ),
  star: (
    <>
      <path d="m12 4.5 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 10.2l5.4-.8z" />
    </>
  ),
  ball: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M4.6 9.5c4 1 10.8 1 14.8 0M12 4.5c-2 4.5-2 10.5 0 15" />
    </>
  ),
  music: (
    <>
      <circle cx="7" cy="17" r="2.5" />
      <path d="M9.5 17V6l8-1.5V15" />
      <circle cx="15" cy="15" r="2.5" />
    </>
  ),
  gamepad: (
    <>
      <rect x="3" y="8" width="18" height="9" rx="4.5" />
      <path d="M8 11v3M6.5 12.5h3M15 12h.01M17 14h.01" />
    </>
  ),
  car: (
    <>
      <path d="M4 15v-2.5l2-4A2 2 0 0 1 7.9 7h8.2a2 2 0 0 1 1.9 1.5l2 4V15" />
      <path d="M4 15h16M7.5 15v1.5M16.5 15v1.5" />
    </>
  ),
  paw: (
    <>
      <circle cx="8" cy="9" r="1.8" />
      <circle cx="16" cy="9" r="1.8" />
      <path d="M12 20c-3 0-4.5-2-4.5-4S9.5 12 12 12s4.5 2 4.5 4-1.5 4-4.5 4z" />
    </>
  ),
  shield: (
    <>
      <path d="M12 4l7 2.5v5c0 4-3 7-7 8.5-4-1.5-7-4.5-7-8.5v-5z" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 5h8v4a4 4 0 0 1-8 0z" />
      <path d="M8 6.5H5.5V8a3 3 0 0 0 2.5 3M16 6.5h2.5V8a3 3 0 0 1-2.5 3M10 19h4M12 13v6" />
    </>
  ),
  warning: (
    <>
      <path d="M12 4.5 20 19H4z" />
      <path d="M12 10v4M12 16.5h.01" />
    </>
  ),
  map: (
    <>
      <path d="M4 6.5 9.5 4.5 14.5 6.5 20 4.5v13L14.5 19.5 9.5 17.5 4 19.5z" />
      <path d="M9.5 4.5v13M14.5 6.5v13" />
    </>
  ),
  list: (
    <>
      <path d="M8 7h11M8 12h11M8 17h11" />
      <path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01" />
    </>
  ),
};

export function Icon({
  name,
  className = "size-5",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  );
}

/**
 * Category slug to icon. Only real slugs from content/*.json appear here;
 * anything unlisted falls back to a neutral mark rather than guessing, which
 * is also what keeps a new category from shipping with a wrong icon.
 */
const BY_SLUG: Record<string, IconName> = {
  // Collectibles
  "collectible-card-sets": "cards",
  "waink-locations": "signal",
  "cocaine-flamingos": "bird",
  "underwater-discoveries": "waves",
  "magazines-books-comics": "book",
  "meditation-spots": "calm",
  styles: "shirt",
  "kenton-sets": "box",
  "ahol-street-art": "spray",

  // Activities
  "strangers-and-freaks": "person",
  "unique-races": "flag",
  "race-challenges": "flag",
  "shooting-ranges": "target",
  "drone-races": "drone",
  stunts: "star",
  challenges: "star",
  "basketball-hoops": "ball",
  "pool-opponents": "ball",
  "mini-golf": "flag",
  "video-games": "gamepad",
  "unique-playlists": "music",

  // Catalogue
  vehicles: "car",
  animals: "paw",
  weapons: "shield",
  equipment: "box",
};

export function categoryIcon(slug: string | null | undefined): IconName {
  if (!slug) return "list";
  return BY_SLUG[slug] ?? "list";
}
