import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getCatalogueGroups, getManifest } from "@/lib/content";
import { catalogueGroupIsIndexable, hubIsIndexable } from "@/lib/indexable";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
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
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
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

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={breadcrumbJsonLd([{ name: "Catalogue", path: PATH }])} />
    </Container>
  );
}
