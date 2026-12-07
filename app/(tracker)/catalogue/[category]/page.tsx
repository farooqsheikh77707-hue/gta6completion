import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  CategoryBreakdown,
  CategoryEvidence,
  CategoryTracking,
} from "@/components/CategoryDetail";
import { Faq } from "@/components/Faq";
import type { FaqEntry } from "@/components/Faq";
import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { Tracker, TrackerControls } from "@/components/Tracker";
import {
  getAllGroups,
  getCatalogueGroup,
  getCatalogueGroups,
  getManifest,
  getRequirementGroups,
  toSlimGroups,
} from "@/lib/content";
import { catalogueGroupIsIndexable } from "@/lib/indexable";
import { buildPageMetadata, formatDate } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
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

  // The 100% requirement this category is counted through, for the "do I need
  // all of them" and "where do I check" answers.
  const requirement = group.trackedVia
    ? getRequirementGroups()
        .flatMap((entry) => entry.requirements)
        .find((entry) => entry.id === group.trackedVia)
    : undefined;

  const lower = group.name.toLowerCase();

  /*
   * Written to the queries people actually use for these pages — "how many
   * vehicles are in GTA 6", "gta 6 all animals list", "do I need to scan
   * every vehicle" — and at a 13-year-old's reading level. Every answer comes
   * from this group's own record, so no page repeats another.
   */
  const faqs: FaqEntry[] = [];

  /*
   * Only the class rows divide the total.
   *
   * This counted every breakdown row and told readers the 277 vehicles were
   * "made up of 7 smaller groups". Two of those seven are a restatement of
   * the 277 itself and a separate 280 that do not count toward it, so the
   * real answer is five.
   */
  const classParts = group.breakdown.filter((part) => part.role === "class");
  const dividingParts =
    classParts.length > 0 ? classParts : group.breakdown.filter((p) => p.role === null);

  faqs.push({
    q: `How many ${lower} are in GTA 6?`,
    a:
      group.total === null
        ? `No guide we read gives a total yet. We would rather tell you that than make one up.`
        : `${group.total}${group.totalConfirmed ? "" : ", as far as anyone has counted"}. ` +
          (dividingParts.length > 0
            ? `That number is made up of ${dividingParts.length} smaller groups, listed above.`
            : `That is the figure our sources agree on.`),
  });

  if (requirement && requirement.totalAvailable !== null) {
    const spare = requirement.totalAvailable - requirement.required;
    faqs.push({
      q: `Do I need all of them for 100%?`,
      a:
        spare > 0
          ? `No. The 100% list only asks for ${requirement.required} of ${requirement.totalAvailable}. That leaves ${spare} you can skip.`
          : `Yes. The 100% list asks for all ${requirement.required}, so there is no room to skip any.`,
    });
  }

  if (requirement?.menuPath) {
    faqs.push({
      q: "Where do I check my count in the game?",
      a: `Go to ${requirement.menuPath}. A guide told us this path, so treat it as a strong hint rather than a certainty.`,
    });
  }

  if (!hasItems) {
    faqs.push({
      q: `Why is there no list of all the ${lower} here?`,
      a: `Because nobody has published a verified list yet. We know the total and we know how many you need, but not the name of each one. A made-up list would be worse than none, so this page gives you the numbers and tells you where they came from. The list appears here when real records exist.`,
    });
  }

  if (group.evidence && group.evidence.agreement > 0) {
    faqs.push({
      q: "Where do these numbers come from?",
      a: `${group.evidence.agreement} published ${group.evidence.agreement === 1 ? "guide" : "guides"} that agree with each other. We have not checked them in our own game, and we cannot tell whether those guides counted separately or copied one another, so we do not call them independent.`,
    });
  }

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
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
      {/* Vehicles are the one catalogue domain with named records behind the
          count. Animals and weapons still have none, and say so. */}
      <CategoryTracking
        group={group}
        records={
          group.id === "vehicles"
            ? { href: "/vehiculos", label: "Browse all 558 vehicles by name" }
            : null
        }
      />

      <Faq path={`/catalogue/${group.slug}`}
        entries={faqs}
        structured={catalogueGroupIsIndexable(group).indexable}
      />

      <SubmitEvidence
        entityId={group.id}
        entityName={group.name}
        path={`/catalogue/${group.slug}`}
        contentVersion={manifest.contentVersion}
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: "Catalogue", path: "/catalogue" },
          { name: group.name, path: `/catalogue/${group.slug}` },
        ])}
      />
    </Container>
  );
}
