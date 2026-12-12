import Image from "next/image";

import {
  imageGrant,
  imageLicence,
  imageSource,
  missionImages,
} from "@/lib/mission-images";
import {
  imageAltEs,
  imageCaptionEs,
  imageShowsEs,
} from "@/lib/mission-visuals-copy";

/**
 * Images the manifest has mapped to this mission, with the step each belongs to.
 *
 * The difference from LandmarkPhoto, which this does not replace: that resolves
 * a region to a photograph of the area and says so in the caption. This renders
 * images somebody has deliberately tied to a specific mission and a specific
 * step, which is the shape a walkthrough actually wants — "this is the shop
 * step one sends you to" rather than "this is the county it is in".
 *
 * Credit is per image rather than per page, because the manifest allows
 * different sources with different licences and a page-level credit line would
 * be wrong as soon as the second source appears.
 */
export function MissionImages({
  missionId,
  stepHeadings,
}: {
  missionId: string;
  /** Headings in walkthrough order, so a step reference can name itself. */
  stepHeadings: readonly (string | null)[];
}) {
  const images = missionImages(missionId);
  if (images.length === 0) return null;

  return (
    <div className="mt-6 space-y-5">
      {images.map((image) => {
        const source = imageSource(image.sourceId);
        /* One of the two carries the right to show this; credit whichever. */
        const licence = image.licenceId ? imageLicence(image.licenceId) : undefined;
        const grant = image.grantId ? imageGrant(image.grantId) : undefined;
        const heading =
          image.illustratesStep !== null
            ? stepHeadings[image.illustratesStep - 1]
            : null;

        return (
          <figure key={image.src}>
            <Image
              src={image.src}
              /* The written description, not the caption. A screen reader
                 wants to know what the photograph shows; the caption's job is
                 to say why it is on the page, and it is read out separately
                 as part of the figure. */
              alt={`${imageAltEs(image.alt)} GTA 6, ${imageShowsEs(image.shows)}.`}
              width={1120}
              height={630}
              sizes="(max-width: 768px) 100vw, 768px"
              className="w-full rounded-card border border-line"
            />
            <figcaption className="mt-2 text-xs text-muted">
              {/* The trailing space is explicit: JSX trims whitespace at the
                  end of a line, so " —" ran straight into the next word. */}
              {image.illustratesStep !== null ? (
                <>
                  <span className="font-semibold text-accent-2">
                    Paso {image.illustratesStep}
                    {heading ? `: ${heading}` : ""} —
                  </span>{" "}
                </>
              ) : null}
              <strong className="text-ink">{imageShowsEs(image.shows)}</strong>.{" "}
              {imageCaptionEs(image.caption)}{" "}
              {image.exact ? null : (
                <>Muestra los alrededores, no el punto exacto. </>
              )}
              {source ? (
                <>
                  Foto de{" "}
                  <a
                    href={source.url}
                    rel="nofollow noopener"
                    target="_blank"
                    className="underline hover:text-ink"
                  >
                    {source.name}
                  </a>
                  {licence ? (
                    <>
                      {" "}
                      con licencia{" "}
                      <a
                        href={licence.url}
                        rel="noopener license"
                        target="_blank"
                        className="underline hover:text-ink"
                      >
                        {licence.name}
                      </a>
                    </>
                  ) : grant ? (
                    /* A permission rather than a public licence, so the credit
                       names the party who gave it instead of a licence page. */
                    <>, usada con permiso de {grant.holder}</>
                  ) : null}
                  .
                </>
              ) : null}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
