import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { Container } from "@/components/Container";
import { LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getManifest } from "@/lib/content";
import { allRegions, regionIsIndexable } from "@/lib/regions-content";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";

const TITLE = "GTA 6 Map Regions — Every Area of Leonida, With Screenshots";
const DESCRIPTION =
  "Every named region of Leonida in GTA 6, with in-game photographs of the landmarks in each one and how many have been mapped so far.";
const PATH = "/regions";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: true,
});

export default function RegionsPage() {
  const manifest = getManifest();
  const regions = allRegions().filter(regionIsIndexable);
  const photoCount = regions.reduce((n, r) => n + r.photos.length, 0);

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        The regions of Leonida
      </h1>
      <p className="mt-2 text-sm text-muted">
        {regions.length} areas, {photoCount} in-game photographs. Pick a region
        to see what it actually looks like and what is in it.
      </p>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {regions.map((region) => {
          const cover = region.photos[0];

          return (
            <li key={region.slug}>
              <Link
                href={`/regions/${region.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface transition-colors hover:border-line-strong"
              >
                {cover ? (
                  <Image
                    src={cover.src}
                    alt={`${cover.subject} in ${region.name}, GTA 6.`}
                    width={800}
                    height={450}
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="aspect-video w-full object-cover"
                  />
                ) : null}

                <span className="flex flex-1 flex-col p-4">
                  <span className="font-semibold text-ink">{region.name}</span>
                  <span className="mt-1 text-sm text-muted">
                    {region.landmarksWithPhotos} photographed landmarks
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="mt-8 text-xs text-muted">
        In-game photographs by{" "}
        <a
          href="https://map.gtadb.org"
          rel="nofollow noopener"
          target="_blank"
          className="underline hover:text-ink"
        >
          gtadb.org
        </a>{" "}
        under{" "}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          rel="noopener license"
          target="_blank"
          className="underline hover:text-ink"
        >
          CC BY 4.0
        </a>
        , self-hosted here. Only the project&apos;s own in-game captures are
        used.
      </p>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "Regions", path: PATH }])} />
    </Container>
  );
}
