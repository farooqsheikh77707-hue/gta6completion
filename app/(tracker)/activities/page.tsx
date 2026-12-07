import type { Metadata } from "next";

import {
  LastVerified,
  MethodologySummary,
  RelatedCategories,
} from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { Tracker, TrackerControls } from "@/components/Tracker";
import {
  getActivityGroups,
  getAllGroups,
  getCollectibleGroups,
  getManifest,
  toSlimGroups,
} from "@/lib/content";
import { aggregateIsIndexable } from "@/lib/indexable";
import {
  buildPageMetadata,
  formatDate,
  itemListJsonLd,
} from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 Side Missions & Activities Checklist";
const DESCRIPTION =
  "Checklist for GTA 6 side missions and activities, with which ones count toward 100% and which are optional.";
const PATH = "/activities";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: aggregateIsIndexable(getActivityGroups()).indexable,
});

export default function ActivitiesPage() {
  const manifest = getManifest();
  const activities = getActivityGroups();

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        GTA 6 Side Missions &amp; Activities Checklist
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Side missions and activities, with the ones that count toward 100% kept
        separate from the optional extras.
      </p>

      <TrackerControls />

      <Tracker
        allGroups={toSlimGroups(getAllGroups())}
        displayGroups={activities}
        lastVerified={formatDate(manifest.updatedAt)}
      />

      {activities.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
          Nothing is published here yet. Activities appear as each one is
          confirmed in game.
        </p>
      ) : null}

      <RelatedCategories categories={getCollectibleGroups()} />
      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={itemListJsonLd(TITLE, PATH, activities)} />
      <JsonLd data={pageGraphJsonLd([{ name: "Activities", path: PATH }])} />
    </Container>
  );
}
