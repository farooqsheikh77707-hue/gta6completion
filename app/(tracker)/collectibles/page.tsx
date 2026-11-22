import type { Metadata } from "next";

import {
  LastVerified,
  MethodologySummary,
  RelatedCategories,
} from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { Tracker, TrackerControls } from "@/components/Tracker";
import {
  getAllGroups,
  getCollectibleGroups,
  getManifest,
  toSlimGroups,
} from "@/lib/content";
import { hubIsIndexable } from "@/lib/indexable";
import {
  breadcrumbJsonLd,
  buildPageMetadata,
  formatDate,
  itemListJsonLd,
} from "@/lib/seo";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 Collectibles Checklist & Tracker";
const DESCRIPTION =
  "Every GTA 6 collectible category we have confirmed, with a checkbox per item, location hints and an honest count of what is still being mapped.";
const PATH = "/collectibles";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // The hub qualifies as soon as one category does.
  indexable: hubIsIndexable(getCollectibleGroups()).indexable,
});

export default function CollectiblesPage() {
  const manifest = getManifest();
  const collectibles = getCollectibleGroups();

  return (
    <Container width="content">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        GTA 6 Collectibles Checklist &amp; Tracker
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Categories are added as players find them. Where a full total is not
        confirmed yet, the count says so rather than guessing.
      </p>

      <TrackerControls />

      <Tracker
        allGroups={toSlimGroups(getAllGroups())}
        displayGroups={collectibles}
        lastVerified={formatDate(manifest.updatedAt)}
      />

      {collectibles.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
          No collectible categories are published yet. They appear here as
          players confirm them and we verify them in game.
        </p>
      ) : null}

      <RelatedCategories categories={collectibles} />
      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={itemListJsonLd(TITLE, PATH, collectibles)} />
      <JsonLd data={breadcrumbJsonLd([{ name: "Collectibles", path: PATH }])} />
    </Container>
  );
}
