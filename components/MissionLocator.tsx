import Image from "next/image";
import Link from "next/link";

import locations from "@/lib/mission-locations.json";
import { locationNoteEs } from "@/lib/mission-visuals-copy";
import { PATHS } from "@/lib/paths";

/**
 * A small map of Leonida with the places this mission names pinned on it.
 *
 * For the mission pages that have no photograph. Their `region` is null, so
 * the region-keyed photo set had nothing to offer them, but their
 * walkthroughs do name real places and the CC BY landmark dataset has exact
 * coordinates for those. A pin on the actual building answers "where is
 * this" better than a photograph of the surrounding region would — the Vice
 * Beach region photo is a rooftop cocktail bar, which under a gym mission
 * tells the reader nothing.
 *
 * Rendered as a static image with positioned markers rather than a Leaflet
 * instance. A locator needs no panning, and a mission page should not pay for
 * a map library and a 564KB dataset to show one dot. The interactive map is
 * one link away for anyone who wants it.
 *
 * Coordinates are normalised 0-1 with y measured from the top, which is the
 * same space as the overview image, so a marker at x 0.5 sits halfway across.
 */

type Place = {
  kind: "point" | "area";
  name: string | null;
  district: string | null;
  region: string | null;
  x: number;
  y: number;
  step: number;
  quote: string;
  status: string[];
  landmarkId?: string;
  basedOn?: number;
};

type Entry = { note: string | null; places: Place[] };

const MISSIONS = locations.missions as Record<string, Entry>;

export function missionLocations(missionId: string): Place[] {
  return MISSIONS[missionId]?.places ?? [];
}

/** Mission ids the locator can draw, for coverage reporting in tests. */
export function missionsWithLocations(): string[] {
  return Object.keys(MISSIONS).filter((id) => missionLocations(id).length > 0);
}

export function MissionLocator({
  missionId,
  stepHeadings,
}: {
  missionId: string;
  stepHeadings: readonly (string | null)[];
}) {
  const entry = MISSIONS[missionId];
  if (!entry || entry.places.length === 0) return null;

  /* Walkthrough order, not authoring order: the caption reads as a list of
     steps, and listing step 5 above step 4 makes it look like a mistake. */
  const places = [...entry.places].sort((a, b) => a.step - b.step);
  const note = entry.note ? locationNoteEs(missionId, entry.note) : null;
  const anyArea = places.some((place) => place.kind === "area");

  return (
    <figure className="mt-6">
      <div className="mx-auto w-full max-w-[22rem]">
        <div className="relative overflow-hidden rounded-card border border-line">
          <Image
            src="/map-overview.jpg"
            /* The markers carry the meaning and they are described in the
               caption, so the base image is the island itself. */
            alt="Mapa de Leonida, GTA 6, con los lugares de esta misión marcados."
            width={768}
            height={1024}
            sizes="(max-width: 480px) 100vw, 352px"
            className="w-full"
          />

          {places.map((place) => {
            /* Labels flip to the left half once a marker is past the middle,
               so they never run off the edge of the map. */
            const onRight = place.x > 0.55;
            return (
              <div
                key={`${place.landmarkId ?? place.region}-${place.step}`}
                className="absolute"
                style={{
                  left: `${place.x * 100}%`,
                  top: `${place.y * 100}%`,
                  transform: "translate(-50%, -50%)",
                }}
              >
                <span
                  aria-hidden="true"
                  className={
                    place.kind === "area"
                      ? "block size-6 rounded-full border-2 border-dashed border-accent-2 bg-accent-2/20"
                      : "block size-3 rounded-full border-2 border-white bg-accent-2 shadow"
                  }
                />
                <span
                  aria-hidden="true"
                  className={`absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded bg-bg/85 px-1.5 py-0.5 text-[10px] font-semibold text-ink ${
                    onRight ? "right-full mr-1.5" : "left-full ml-1.5"
                  }`}
                >
                  {place.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <figcaption className="mt-2 text-xs text-muted">
        {places.map((place) => {
          const heading = stepHeadings[place.step - 1];
          const where = [place.district, place.region]
            .filter(Boolean)
            .join(", ");
          return (
            <span key={`${place.landmarkId ?? place.region}-${place.step}`} className="block">
              <span className="font-semibold text-accent-2">
                Paso {place.step}
                {heading ? `: ${heading}` : ""} —
              </span>{" "}
              <strong className="text-ink">{place.name}</strong>
              {place.kind === "area" ? (
                <>, una zona y no una dirección concreta.</>
              ) : (
                <>{where ? ` en ${where}.` : "."}</>
              )}{" "}
              {place.status.length > 0 ? (
                <>Consta como {place.status.join(", ")}, así que tómalo como no confirmado. </>
              ) : null}
            </span>
          );
        })}

        {anyArea ? (
          <span className="mt-1 block">
            Un círculo discontinuo es una zona, y el marcador está en su centro,
            no en una puerta.
          </span>
        ) : null}

        {note ? <span className="mt-1 block">{note}</span> : null}

        <span className="mt-1 block">
          Posiciones del conjunto de lugares de{" "}
          <a
            href="https://map.gtadb.org"
            rel="nofollow noopener"
            target="_blank"
            className="underline hover:text-ink"
          >
            gtadb.org
          </a>
          , con licencia{" "}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            rel="noopener license"
            target="_blank"
            className="underline hover:text-ink"
          >
            CC BY 4.0
          </a>
          .{" "}
          <Link href={PATHS.map} className="underline hover:text-ink">
            Abrir el mapa completo
          </Link>
          .
        </span>
      </figcaption>
    </figure>
  );
}
