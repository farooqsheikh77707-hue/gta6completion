import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  CategoryBreakdown,
  CategoryEvidence,
  CategoryTracking,
} from "@/components/CategoryDetail";
import {
  LastVerified,
  MethodologySummary,
  RelatedCategories,
} from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { Tracker, TrackerControls } from "@/components/Tracker";
import {
  getAllGroups,
  getCollectibleGroup,
  getCollectibleGroups,
  getManifest,
  getSources,
  toSlimGroups,
} from "@/lib/content";
import { groupIsIndexable } from "@/lib/indexable";
import {
  breadcrumbJsonLd,
  buildPageMetadata,
  formatDate,
  itemListJsonLd,
} from "@/lib/seo";
import { CategoryGuide } from "@/components/CategoryGuide";
import { Container } from "@/components/Container";
import { LandmarkPhoto } from "@/components/LandmarkPhoto";
import { SetSizeChart } from "@/components/SetSizeChart";

type RouteParams = { category: string };

export function generateStaticParams(): RouteParams[] {
  return getCollectibleGroups()
    .filter((group) => group.slug !== null)
    .map((group) => ({ category: group.slug as string }));
}

/** Nothing outside generateStaticParams is a real category. */
export const dynamicParams = false;

function titleFor(name: string): string {
  return `GTA 6 ${name} Locations & Checklist`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { category } = await params;
  const group = getCollectibleGroup(category);

  if (!group) {
    return { title: "Category not found", robots: { index: false } };
  }

  return buildPageMetadata({
    title: titleFor(group.name),
    description:
      group.blurb ??
      `Checklist and location hints for every ${group.name} in GTA 6, with how many are confirmed so far.`,
    path: `/collectibles/${group.slug}`,
    // Each category earns its own indexing.
    indexable: groupIsIndexable(group).indexable,
  });
}

export default async function CollectibleCategoryPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { category } = await params;
  const group = getCollectibleGroup(category);

  if (!group) notFound();

  const manifest = getManifest();
  const related = getCollectibleGroups().filter((other) => other.id !== group.id);

  return (
    <Container width="content">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        GTA 6 {group.name} Locations &amp; Checklist
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        {group.blurb ??
          `Every ${group.name} we have confirmed, with a location hint for each one.`}
      </p>

      {/* The guide comes before the checklist on purpose: someone arriving
          from a search wants to know how to recognise the thing, not a
          filter row. */}
      <CategoryGuide
        sections={group.guide}
        sources={getSources()}
        categoryName={group.name}
      />

      {/* Card duplicates are sold at pawn shops, so a picture of one is
          actually relevant rather than decorative. */}
      {group.id === "collectible-card-sets" ? (
        <LandmarkPhoto
          place="place-pawn-and-gun"
          context="selling duplicate cards"
        />
      ) : null}

      {/* Where a category's parts differ in size, the chart makes the
          "skip the biggest" advice obvious in a way the sentence does not. */}
      {group.id === "collectible-card-sets" ? (
        <SetSizeChart
          sets={group.breakdown}
          skipCount={3}
          caption="Every set is a different size, and you only need fifteen of the eighteen. Skipping the three longest is the difference between hunting 372 cards and 480."
        />
      ) : null}

      <CategoryBreakdown
        group={group}
        heading={`All ${group.breakdown.length} ${group.name.toLowerCase()}`}
      />

      <h2 className="mt-10 text-section font-bold tracking-tight">
        Track your {group.name.toLowerCase()}
      </h2>

      <div className="mt-4">
        <TrackerControls />
      </div>

      <Tracker
        allGroups={toSlimGroups(getAllGroups())}
        displayGroups={[group]}
        lastVerified={formatDate(manifest.updatedAt)}
      />

      <CategoryEvidence group={group} />
      <CategoryTracking group={group} />

      <SubmitEvidence
        entityId={group.id}
        entityName={group.name}
        path={`/collectibles/${group.slug}`}
        contentVersion={manifest.contentVersion}
      />

      <RelatedCategories categories={related} />
      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={itemListJsonLd(
          titleFor(group.name),
          `/collectibles/${group.slug}`,
          [group],
        )}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Collectibles", path: "/collectibles" },
          { name: group.name, path: `/collectibles/${group.slug}` },
        ])}
      />
    </Container>
  );
}
