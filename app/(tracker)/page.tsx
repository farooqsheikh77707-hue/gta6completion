import type { Metadata } from "next";

import { BackupReminder } from "@/components/BackupReminder";
import { ContinueCard } from "@/components/ContinueCard";
import { DataPanel } from "@/components/DataPanel";
import {
  Changelog,
  LastVerified,
  MethodologySummary,
  RelatedCategories,
} from "@/components/InfoSections";
import { Overview } from "@/components/Overview";
import type { OverviewCard } from "@/components/Overview";
import { WhatsNew } from "@/components/WhatsNew";
import {
  getActivityGroups,
  getAllGroups,
  getChangelog,
  getCollectibleGroups,
  getManifest,
  getMissionGroups,
  getRecentChanges,
  toSlimGroups,
} from "@/lib/content";
import { JsonLd } from "@/components/JsonLd";
import { buildPageMetadata, homeTitle, webApplicationJsonLd } from "@/lib/seo";
import { Container } from "@/components/Container";

const DESCRIPTION =
  "Free GTA 6 completion tracker, no signup. Tick off missions, collectibles and activities, and watch your 100% progress update as you go.";

export const metadata: Metadata = buildPageMetadata({
  title: homeTitle(getManifest().updatedAt),
  description: DESCRIPTION,
  path: "/",
  // The home page is the tool itself, so it is always eligible.
  indexable: true,
});

export default function HomePage() {
  const manifest = getManifest();
  const missions = getMissionGroups();
  const collectibles = getCollectibleGroups();
  const activities = getActivityGroups();
  const allGroups = toSlimGroups(getAllGroups());

  const cards: OverviewCard[] = [
    {
      href: "/missions",
      title: "Story missions",
      groupIds: missions.map((group) => group.id),
    },
    {
      href: "/collectibles",
      title: "Collectibles",
      groupIds: collectibles.map((group) => group.id),
    },
    {
      href: "/activities",
      title: "Side activities",
      groupIds: activities.map((group) => group.id),
    },
    ...collectibles.map((group) => ({
      href: `/collectibles/${group.slug}`,
      title: group.name,
      groupIds: [group.id],
    })),
  ];

  return (
    <Container>
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        GTA 6 100% Completion Tracker
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Tick things off as you play and your 100% progress updates instantly.
        No account, spoiler-free by default, and saved in this browser.
      </p>

      <WhatsNew
        changes={getRecentChanges()}
        contentVersion={manifest.contentVersion}
      />
      <ContinueCard allGroups={allGroups} />
      <BackupReminder contentVersion={manifest.contentVersion} />

      <Overview allGroups={allGroups} cards={cards} />

      <div className="mt-6">
        <DataPanel contentVersion={manifest.contentVersion} />
      </div>

      <Changelog entries={getChangelog()} />
      <RelatedCategories categories={collectibles} />
      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={webApplicationJsonLd(DESCRIPTION)} />
    </Container>
  );
}
