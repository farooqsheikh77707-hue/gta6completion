import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  CategoryBreakdown,
  CategoryEvidence,
  CategoryTracking,
} from "@/components/CategoryDetail";
import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { Tracker, TrackerControls } from "@/components/Tracker";
import {
  getAllGroups,
  getCatalogueGroup,
  getCatalogueGroups,
  getManifest,
  toSlimGroups,
} from "@/lib/content";
import { catalogueGroupIsIndexable } from "@/lib/indexable";
import { breadcrumbJsonLd, buildPageMetadata, formatDate } from "@/lib/seo";
import { Container } from "@/components/Container";

type RouteParams = { category: string };

export function generateStaticParams(): RouteParams[] {
  return getCatalogueGroups()
    .filter((group) => group.slug !== null)
    .map((group) => ({ category: group.slug as string }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { category } = await params;
  const group = getCatalogueGroup(category);

  if (!group) return { title: "Not found", robots: { index: false } };

  return buildPageMetadata({
    title: `GTA 6 ${group.name} — How Many There Are`,
    // Written for the search result rather than taken from the blurb: the
    // blurb explains the nuance, which is what the page is for, but what
    // someone searching needs first is the number.
    description:
      `How many ${group.name.toLowerCase()} are in GTA 6` +
      (group.total === null ? "" : ` — ${group.total} of them`) +
      `, how many the 100% requirement actually needs, and what that total is made of.`,
    path: `/catalogue/${group.slug}`,
    indexable: catalogueGroupIsIndexable(group).indexable,
  });
}

export default async function CatalogueCategoryPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { category } = await params;
  const group = getCatalogueGroup(category);

  if (!group) notFound();

  const manifest = getManifest();
  const hasItems = group.items.some((item) => item.status === "active");

  return (
    <Container width="content">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        GTA 6 {group.name}
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        {group.blurb ?? `How many ${group.name.toLowerCase()} there are.`}
      </p>

      {/* The tracker only appears once there is something to tick. */}
      {hasItems ? (
        <>
          <TrackerControls />
          <Tracker
            allGroups={toSlimGroups(getAllGroups())}
            displayGroups={[group]}
            lastVerified={formatDate(manifest.updatedAt)}
          />
        </>
      ) : null}

      <CategoryBreakdown group={group} />
      <CategoryEvidence group={group} />
      <CategoryTracking group={group} />

      <SubmitEvidence
        entityId={group.id}
        entityName={group.name}
        path={`/catalogue/${group.slug}`}
        contentVersion={manifest.contentVersion}
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Catalogue", path: "/catalogue" },
          { name: group.name, path: `/catalogue/${group.slug}` },
        ])}
      />
    </Container>
  );
}
