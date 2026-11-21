# The atlas coordinate system

`lib/map.ts`. Coordinate system id: **`atlas_map_v1`**.

## Coordinates are not geographic

`x` and `y` run **0 to 1** across whatever base layer is in use, under a
named, versioned transform. They are not latitude and longitude, and they are
not in-game world units.

Every response that carries coordinates names the system, because these
numbers are meaningless without it. `/api/map/markers` with a geographic
bbox is rejected with an explanation rather than returning an empty array — a
caller passing lat/long deserves to be told.

**If the base artwork changes, the version changes with it.** Never
reinterpret existing numbers against a new image: every stored marker would
silently move, and nobody would see it happen.

## Location accuracy and what the public sees

| `accuracy` | Shown as | Claim |
| --- | --- | --- |
| `exact` | pin | It is here |
| `high` | pin | It is here |
| `approximate` | area | It is around here |
| `unknown` | nothing | — |
| `disputed` | nothing | — |

A pin asserts "it is here", so it is only used when the location is exact or
high confidence. An approximate location is drawn as an **area**, which is an
honest claim about a vaguer thing. Unknown and disputed locations are not
shown at all — a marker in the wrong place is worse than no marker, because
a reader cannot tell it is wrong.

## Visibility is enforced server-side, twice

This rule must not be allowed to fail, so there are two independent guards:

1. `toPublicGroups` strips non-visible locations at every server-to-client
   boundary. This matters because a group passed to a client component is
   **serialised into the page's HTML** — "the UI does not render it" is not
   the same as "the browser never received it".
2. `publicMapMarkers` filters again when building markers.

The second was there first; the first was added in M9 after noticing that
item locations were reaching page payloads unfiltered. Nothing had leaked,
because no locations are published yet, but it was one content update away.

Unfiltered locations stay in the content bundle so the editorial tooling can
see the truth. `getContent()` has them; every accessor in `lib/content.ts`
does not.

## Regions

`content/regions.json` holds nine region outlines. These are **our own
schematic shapes**: they are not traced from any map and do not describe real
geography. They exist so the page has a frame to hang markers on until
original base artwork is approved.

`/api/map/regions` says this in the response body, because a caller receiving
a polygon will otherwise reasonably assume it is a boundary.

## MapLibre

Not used. It costs roughly 220 KB gzipped, and there are currently zero
markers to show and no approved base artwork to show them on. `/map` renders
an SVG schematic instead.

The coordinates are already normalised and versioned, so moving to MapLibre
later is a rendering change, not a data migration. **Base map artwork needs
approval before that happens** — it is on the ask-first list.
