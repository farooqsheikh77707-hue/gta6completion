import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { Container } from "@/components/Container";
import { LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { landmarkSubject } from "@/components/LandmarkPhoto";
import { getManifest } from "@/lib/content";
import { allRegions, regionIsIndexable } from "@/lib/regions-content";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";

const TITLE = "Regiones del mapa de GTA 6: todas las zonas de Leonida, con capturas";
const DESCRIPTION =
  "Todas las regiones con nombre de Leonida en GTA 6, con fotos del juego de los sitios emblemáticos de cada una y cuántos se han cartografiado hasta ahora.";
const PATH = "/regiones";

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
        Las regiones de Leonida
      </h1>
      <p className="mt-2 text-sm text-muted">
        {regions.length} zonas, {photoCount} fotos del juego. Elige una región
        para ver cómo es de verdad y qué hay en ella.
      </p>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {regions.map((region) => {
          const cover = region.photos[0];

          return (
            <li key={region.slug}>
              <Link
                href={`/regiones/${region.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface transition-colors hover:border-line-strong"
              >
                {cover ? (
                  <Image
                    src={cover.src}
                    alt={`${landmarkSubject(cover.subject)} en ${region.name}, GTA 6.`}
                    width={800}
                    height={450}
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="aspect-video w-full object-cover"
                  />
                ) : null}

                <span className="flex flex-1 flex-col p-4">
                  <span className="font-semibold text-ink">{region.name}</span>
                  <span className="mt-1 text-sm text-muted">
                    {region.landmarksWithPhotos} sitios emblemáticos fotografiados
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="mt-8 text-xs text-muted">
        Fotos del juego de{" "}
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
        , alojadas aquí por nosotros. Solo usamos las capturas del juego que
        hace el propio proyecto.
      </p>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "Regiones", path: PATH }])} />
    </Container>
  );
}
