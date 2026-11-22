import type { Metadata } from "next";
import Link from "next/link";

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
  getCollectibleGroups,
  getManifest,
  getMissionGroups,
  toSlimGroups,
} from "@/lib/content";
import { missionsPageIsIndexable } from "@/lib/indexable";
import {
  breadcrumbJsonLd,
  buildPageMetadata,
  formatDate,
  itemListJsonLd,
} from "@/lib/seo";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 Mission List & Progress Tracker";
const DESCRIPTION =
  "Every confirmed GTA 6 story mission, grouped by chapter, with a checkbox for each one and spoiler-free names until you reveal them.";
const PATH = "/missions";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // Gated on a chapter intro for every chapter, not on per-mission notes.
  indexable: missionsPageIsIndexable(getMissionGroups()).indexable,
});

export default function MissionsPage() {
  const manifest = getManifest();
  const missions = getMissionGroups();

  return (
    <Container width="content">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        GTA 6 Mission List &amp; Progress Tracker
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Story missions grouped by chapter. Spoiler-free mode hides names until
        you check a mission off or reveal it yourself.
      </p>

      <TrackerControls />

      <Tracker
        allGroups={toSlimGroups(getAllGroups())}
        displayGroups={missions}
        lastVerified={formatDate(manifest.updatedAt)}
        emptyMessage="The story list is still being confirmed â€” check back"
      />

      {missions.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
          No missions are published yet. They appear here as each one is
          confirmed in game, so nothing on this page is guesswork.
        </p>
      ) : null}

      <RelatedCategories categories={getCollectibleGroups()} />
      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Missions cannot be replayed</h2>
        <p className="mt-2 text-muted">
          There is no mission replay in GTA 6, so anything tied to a mission or
          a chapter is gone for that save once you move past it. The final
          mission is a point of no return for whatever you have left undone.
        </p>
        <Link
          href="/missables"
          className="mt-1.5 inline-block font-medium hover:text-accent"
        >
          What you can miss, and how well established each warning is →
        </Link>
      </section>

      <SubmitEvidence
        entityId="missions"
        entityName="the mission list"
        path={PATH}
        contentVersion={manifest.contentVersion}
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={itemListJsonLd(TITLE, PATH, missions)} />
      <JsonLd data={breadcrumbJsonLd([{ name: "Missions", path: PATH }])} />
    </Container>
  );
}
