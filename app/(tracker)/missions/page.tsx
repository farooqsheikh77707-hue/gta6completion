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
import { missionSlug, missionsWithPages } from "@/lib/missions";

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
  const withWalkthroughs = missionsWithPages(missions);

  return (
    <Container width="content">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        GTA 6 Mission List &amp; Progress Tracker
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Story missions grouped by chapter. Spoiler-free mode hides names until
        you check a mission off or reveal it yourself.
      </p>

      {/* Walkthroughs first. Someone searching for a mission by name wants
          the guide, not a checkbox — and nothing else on the site linked to
          these pages, so they were unreachable except by URL. */}
      {withWalkthroughs.length > 0 ? (
        <section className="mb-8">
          <h2 className="text-section font-bold tracking-tight">
            Mission walkthroughs
          </h2>
          <p className="mt-1 text-sm text-muted">
            Written up step by step, with story beats hidden until you reveal
            them. More are added as they are researched.
          </p>

          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {withWalkthroughs.map(({ mission, chapter }) => (
              <li key={mission.id}>
                <Link
                  href={`/missions/${missionSlug(mission.id)}`}
                  className="flex h-full flex-col rounded-card border border-line bg-surface p-3 transition-colors hover:border-line-strong"
                >
                  <span className="font-medium text-ink">{mission.name}</span>
                  <span className="mt-0.5 text-xs text-muted">
                    {chapter.name} ·{" "}
                    {mission.walkthrough?.steps.length ?? 0} steps
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <TrackerControls />

      <Tracker
        allGroups={toSlimGroups(getAllGroups())}
        displayGroups={missions}
        collapseGroups
        lastVerified={formatDate(manifest.updatedAt)}
        emptyMessage="The story list is still being confirmed — check back"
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
