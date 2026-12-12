import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getCatalogueGroups, getManifest } from "@/lib/content";
import { catalogueGroupIsIndexable, hubIsIndexable } from "@/lib/indexable";
import { PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 Vehicles, Animals & Weapons — Counts & Checklists";
const DESCRIPTION =
  "How many vehicles, animals and weapons exist in GTA 6, how many each 100% requirement actually needs, and what those totals are made of.";
const PATH = "/catalogue";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: hubIsIndexable(getCatalogueGroups(), catalogueGroupIsIndexable)
    .indexable,
});

export default function CataloguePage() {
  const manifest = getManifest();
  const groups = getCatalogueGroups();

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        Vehicles, animals &amp; weapons
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        The things you discover rather than complete. Each one shows how many
        exist, how many the 100% requirement actually needs, and which of those
        figures is corroborated.
      </p>

      <ul className="grid gap-3 sm:grid-cols-2">
        {groups.map((group) => {
          const optional = group.requiredFor100 === false;
          return (
            <li key={group.id}>
              <Link
                href={`/catalogue/${group.slug}`}
                className="block h-full rounded-lg border border-line bg-surface p-3 transition-colors hover:border-accent/50"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{group.name}</span>
                  <span className="shrink-0 text-sm tabular-nums text-muted">
                    {group.total ?? "?"}
                  </span>
                </div>
                {group.blurb ? (
                  <p className="mt-1.5 line-clamp-3 text-xs text-muted">
                    {group.blurb}
                  </p>
                ) : null}
                {optional ? (
                  <p className="mt-1.5 text-[11px] text-muted/70">
                    Not required for 100%
                  </p>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      {groups.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
          Nothing is published here yet.
        </p>
      ) : null}

      {/*
        Said at the top level rather than only inside each category.

        Somebody searching for one named vehicle lands here and finds a
        number. Telling them why, and where the site does list things one by
        one, is the difference between a page that looks unfinished and one
        that is being straight about what exists.
      */}
      {/*
        This section used to say the whole catalogue was counts rather than
        lists. Vehicles stopped being true the week 558 of them arrived with
        names and sources, so the page now distinguishes the one domain that
        has records from the two that still do not.
      */}
      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Which of these are lists, and which are just counts
        </h2>
        <p className="mt-2 text-muted">
          Vehicles are a list.{" "}
          <Link href="/vehiculos" className="font-medium hover:text-accent">
            All 558 are named
          </Link>{" "}
          — the 277 base models that count toward 100% and the 281 standout
          one-offs that do not — each with the guides reporting it and, where
          anybody has published one, a spawn.
        </p>
        <p className="mt-2 text-muted">
          Animals and weapons are still counts. Nobody has published a
          verified list naming each one, and a list of 255 invented animal
          names would rank well and waste your time, so there is not one. They
          become lists the week real records exist.
        </p>
        <p className="mt-2 text-muted">
          The other parts of this site that name every entry are{" "}
          <Link href={PATHS.map} className="font-medium hover:text-accent">
            the map
          </Link>{" "}
          with 4,102 places,{" "}
          <Link href="/cartas" className="font-medium hover:text-accent">
            the collectible cards
          </Link>{" "}
          with all 480 and directions to each, and{" "}
          <Link href={PATHS.missions} className="font-medium hover:text-accent">
            the missions
          </Link>
          .
        </p>
      </section>

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "Catalogue", path: PATH }])} />
    </Container>
  );
}
