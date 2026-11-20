import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  LastVerified,
  MethodologySummary,
  RelatedCategories,
} from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { Tracker, TrackerControls } from "@/components/Tracker";
import {
  getAllGroups,
  getCollectibleGroup,
  getCollectibleGroups,
  getManifest,
  toSlimGroups,
} from "@/lib/content";
import { groupIsIndexable } from "@/lib/indexable";
import { isCrossChecked } from "@/lib/types";
import {
  breadcrumbJsonLd,
  buildPageMetadata,
  formatDate,
  itemListJsonLd,
} from "@/lib/seo";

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
    <>
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        GTA 6 {group.name} Locations &amp; Checklist
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        {group.blurb ??
          `Every ${group.name} we have confirmed, with a location hint for each one.`}
      </p>

      <TrackerControls />

      <Tracker
        allGroups={toSlimGroups(getAllGroups())}
        displayGroups={[group]}
        lastVerified={formatDate(manifest.updatedAt)}
      />

      {group.evidence ? (
        <section className="mt-8 text-sm">
          <h2 className="text-base font-semibold">Where these numbers come from</h2>
          <p className="mt-2 text-muted">
            {isCrossChecked(group.evidence)
              ? `Cross-checked across ${group.evidence.agreement} independent sources that agree. Not confirmed in game by us.`
              : `Reported by ${group.evidence.agreement} source${group.evidence.agreement === 1 ? "" : "s"}. Not corroborated, and not confirmed in game by us.`}
          </p>
          {group.evidence.conflicts.length > 0 ? (
            <ul className="mt-2 space-y-1 rounded border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-warn">
              {group.evidence.conflicts.map((conflict) => (
                <li key={conflict}>{conflict}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {group.breakdown.length > 0 ? (
        <section className="mt-8 text-sm">
          <h2 className="text-base font-semibold">What the total is made of</h2>
          <ul className="mt-2 divide-y divide-line rounded-lg border border-line bg-surface">
            {group.breakdown.map((part) => (
              <li
                key={part.name}
                className="flex items-baseline justify-between gap-3 px-3 py-2"
              >
                <span>{part.name}</span>
                <span className="shrink-0 tabular-nums text-muted">
                  {part.total ?? "not counted"}
                </span>
              </li>
            ))}
          </ul>
          {group.breakdown.some((part) => part.note) ? (
            <ul className="mt-2 space-y-1 text-xs text-muted">
              {group.breakdown
                .filter((part) => part.note)
                .map((part) => (
                  <li key={`${part.name}-note`}>
                    {part.name}: {part.note}
                  </li>
                ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {group.trackedVia ? (
        <section className="mt-8 text-sm">
          <h2 className="text-base font-semibold">How to track this</h2>
          <p className="mt-2 text-muted">
            Individual locations are not published yet — nobody has a verified
            full set, and we will not invent them. In the meantime this
            category is counted through its 100% requirement, where you can
            record how many you have found.
          </p>
          <Link
            href="/gta-6-100-percent-completion"
            className="mt-1.5 inline-block font-medium hover:text-accent"
          >
            Track it on the 100% requirements page →
          </Link>
        </section>
      ) : null}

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
    </>
  );
}
