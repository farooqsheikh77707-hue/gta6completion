import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getManifest } from "@/lib/content";
import {
  allRegions,
  findRegion,
  regionIsIndexable,
} from "@/lib/regions-content";
import { buildPageMetadata } from "@/lib/seo";
import { fill, ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

type RouteParams = { slug: string };

export function generateStaticParams(): RouteParams[] {
  return allRegions()
    .filter(regionIsIndexable)
    .map((region) => ({ slug: region.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { slug } = await params;
  const region = findRegion(slug);

  if (!region) return { title: "Not found", robots: { index: false } };

  /*
   * The long suffix pushed "Vice City International Airport" to 76 chars,
   * past what Google shows. Long names get the short title; short ones keep
   * the descriptive version, which earns the click.
   */
  const base = `GTA 6 ${region.name}`;
  const full = `${base} — What It Looks Like and What Is There`;

  return buildPageMetadata({
    title: full.length <= 65 ? full : `${base} — Map Area and Landmarks`,
    description: `A look around ${region.name} in GTA 6, with in-game photographs of its landmarks and what the area holds.`,
    path: `/regions/${region.slug}`,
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
        <Link href="/regions" className="hover:text-ink">
          Regions
        </Link>
      </nav>

      <h1 className="mt-2 text-page-title">
        GTA 6 {region.name}
      </h1>
      <p className="mt-2 text-sm text-muted">
        {region.landmarksWithPhotos} named landmarks in {region.name} have been
        photographed in game. Here is what the area looks like.
      </p>

      {hero ? (
        <figure className="mt-6">
          <Image
            src={hero.src}
            alt={`${hero.subject} in ${region.name}, GTA 6.`}
            width={1120}
            height={630}
            sizes="(max-width: 768px) 100vw, 1024px"
            priority
            className="w-full rounded-card border border-line"
          />
          <figcaption className="mt-2 text-xs text-muted">
            {hero.subject}
            {hero.district ? `, ${hero.district}` : ""}
          </figcaption>
        </figure>
      ) : null}

      {rest.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-section">
            More of {region.name}
          </h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {rest.map((photo) => (
              <li key={photo.key}>
                <figure>
                  <Image
                    src={photo.src}
                    alt={`${photo.subject} in ${region.name}, GTA 6.`}
                    width={800}
                    height={450}
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="w-full rounded-card border border-line"
                  />
                  <figcaption className="mt-1.5 text-xs text-muted">
                    <strong className="text-ink">{photo.subject}</strong>
                    {photo.kind ? ` · ${photo.kind}` : ""}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Faq path={`/regions/${region.slug}`}
        entries={[
          {
            q: `Where is ${region.name} in GTA 6?`,
            a: `${region.name} is one of the named regions of Leonida. The map shows where it sits relative to everywhere else, and these photographs show what it actually looks like on the ground.`,
          },
          {
            q: `What is in ${region.name}?`,
            a: `${region.landmarksWithPhotos} named landmarks here have been photographed so far, from shops and motels to bridges and parks. The pictures above are a sample rather than the full list.`,
          },
          {
            q: "Are these real screenshots?",
            a: "Yes. They are in-game captures published by the gtadb.org project under a Creative Commons licence that allows reuse with credit. We host our own copies and credit them on the page.",
          },
        ]}
        heading={fill(ui.common.questionsAbout, { name: region.name })}
        structured={regionIsIndexable(region)}
      />

      {others.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-section">
            Other parts of Leonida
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {others.map((r) => (
              <li key={r.slug}>
                <Link
                  href={`/regions/${r.slug}`}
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
        , self-hosted here.
      </p>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: "Regions", path: "/regions" },
          { name: region.name, path: `/regions/${region.slug}` },
        ])}
      />
    </Container>
  );
}
