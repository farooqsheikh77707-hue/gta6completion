import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import {
  landmarkDistrict,
  landmarkSubject,
} from "@/components/LandmarkPhoto";
import { getManifest } from "@/lib/content";
import {
  allRegions,
  findRegion,
  regionIsIndexable,
} from "@/lib/regions-content";
import { buildPageMetadata } from "@/lib/seo";
import {
  fill,
  mapCategoryLabel,
  mapStatusLabel,
  mapTypeLabel,
  ui,
} from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

type RouteParams = { slug: string };

export function generateStaticParams(): RouteParams[] {
  return allRegions()
    .filter(regionIsIndexable)
    .map((region) => ({ slug: region.slug }));
}

export const dynamicParams = false;

/**
 * The Spanish for a photo's tag. Tags are the landmark data's own keys: a
 * category ("#gas"), a building type ("enterable") or a recorded doubt
 * ("demolished"). Each goes through the map's dictionary; a key it does not
 * know (the "l4"-style codes) is printed as it is.
 */
function kindLabel(kind: string): string {
  if (kind.startsWith("#")) {
    const key = kind.slice(1);
    return key in ui.map.category ? mapCategoryLabel(key) : kind;
  }
  if (kind in ui.map.status) return mapStatusLabel(kind);
  if (kind in ui.map.type) return mapTypeLabel(kind);
  return kind;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { slug } = await params;
  const region = findRegion(slug);

  if (!region) return { title: "No encontrado", robots: { index: false } };

  /*
   * The long suffix pushed "Vice City International Airport" to 76 chars,
   * past what Google shows. Long names get the short title; short ones keep
   * the descriptive version, which earns the click.
   */
  const base = `GTA 6 ${region.name}`;
  const full = `${base}: cómo es y qué hay`;

  return buildPageMetadata({
    title: full.length <= 65 ? full : `${base}: zona del mapa y sitios emblemáticos`,
    description: `Un recorrido por ${region.name} en GTA 6, con fotos del juego de sus sitios emblemáticos y lo que hay en la zona.`,
    path: `/regiones/${region.slug}`,
    indexable: regionIsIndexable(region),
  });
}

export default async function RegionPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { slug } = await params;
  const region = findRegion(slug);

  if (!region) notFound();

  const manifest = getManifest();
  const others = allRegions()
    .filter((r) => r.slug !== region.slug && regionIsIndexable(r))
    .slice(0, 8);

  const [hero, ...rest] = region.photos;

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href="/regiones" className="hover:text-ink">
          Regiones
        </Link>
      </nav>

      <h1 className="mt-2 text-page-title">
        GTA 6 {region.name}
      </h1>
      <p className="mt-2 text-sm text-muted">
        Se han fotografiado en el juego {region.landmarksWithPhotos} sitios
        emblemáticos con nombre de {region.name}. Así es la zona.
      </p>

      {hero ? (
        <figure className="mt-6">
          <Image
            src={hero.src}
            alt={`${landmarkSubject(hero.subject)} en ${region.name}, GTA 6.`}
            width={1120}
            height={630}
            sizes="(max-width: 768px) 100vw, 1024px"
            priority
            className="w-full rounded-card border border-line"
          />
          <figcaption className="mt-2 text-xs text-muted">
            {landmarkSubject(hero.subject)}
            {hero.district ? `, ${landmarkDistrict(hero.district)}` : ""}
          </figcaption>
        </figure>
      ) : null}

      {rest.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-section">
            Más de {region.name}
          </h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {rest.map((photo) => (
              <li key={photo.key}>
                <figure>
                  <Image
                    src={photo.src}
                    alt={`${landmarkSubject(photo.subject)} en ${region.name}, GTA 6.`}
                    width={800}
                    height={450}
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="w-full rounded-card border border-line"
                  />
                  <figcaption className="mt-1.5 text-xs text-muted">
                    <strong className="text-ink">
                      {landmarkSubject(photo.subject)}
                    </strong>
                    {photo.kind ? ` · ${kindLabel(photo.kind)}` : ""}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Faq path={`/regiones/${region.slug}`}
        entries={[
          {
            q: `¿Dónde está ${region.name} en GTA 6?`,
            a: `${region.name} es una de las regiones con nombre de Leonida. El mapa muestra dónde queda respecto a todo lo demás, y estas fotos muestran cómo es de verdad sobre el terreno.`,
          },
          {
            q: `¿Qué hay en ${region.name}?`,
            a: `Hasta ahora se han fotografiado ${region.landmarksWithPhotos} sitios emblemáticos con nombre de esta zona, desde tiendas y moteles hasta puentes y parques. Las fotos de arriba son una muestra, no la lista completa.`,
          },
          {
            q: "¿Son capturas reales?",
            a: "Sí. Son capturas del juego que publica el proyecto gtadb.org con una licencia Creative Commons que permite reutilizarlas dando crédito. Alojamos nuestras propias copias y damos el crédito en la página.",
          },
        ]}
        heading={fill(ui.common.questionsAbout, { name: region.name })}
        structured={regionIsIndexable(region)}
      />

      {others.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-section">
            Otras partes de Leonida
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {others.map((r) => (
              <li key={r.slug}>
                <Link
                  href={`/regiones/${r.slug}`}
                  className="row-tap flex items-center rounded-card border border-line px-3 text-sm text-muted hover:border-line-strong hover:text-ink"
                >
                  {r.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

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
        , alojadas aquí por nosotros.
      </p>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: "Regiones", path: "/regiones" },
          { name: region.name, path: `/regiones/${region.slug}` },
        ])}
      />
    </Container>
  );
}
