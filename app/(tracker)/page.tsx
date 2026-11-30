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
  DatabaseGrid,
  Hero,
  MapPreview,
  ThreeSystems,
} from "@/components/Home";
import type { DatabaseEntry, SystemCard } from "@/components/Home";
import {
  getActivityGroups,
  getAllGroups,
  getCatalogueGroups,
  getChangelog,
  getCollectibleGroups,
  getManifest,
  getMissionGroups,
  getPublicMarkers,
  getRecentChanges,
  getRequirementGroups,
  getTrophies,
  toSlimGroups,
} from "@/lib/content";
import landmarkSummary from "@/lib/landmark-summary.json";
import { JsonLd } from "@/components/JsonLd";
import { computeCompletion } from "@/lib/completion";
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

/** Active trackable items across a set of groups. */
function itemCount(groups: { items: { status: string }[] }[]): number {
  return groups.reduce(
    (total, group) =>
      total + group.items.filter((item) => item.status === "active").length,
    0,
  );
}

export default function HomePage() {
  const manifest = getManifest();
  const missions = getMissionGroups();
  const collectibles = getCollectibleGroups();
  const activities = getActivityGroups();
  const catalogue = getCatalogueGroups();
  const allGroups = toSlimGroups(getAllGroups());

  // Every figure below is derived here, from the content bundle, so none of
  // them can drift out of step with the data.
  const requirementCount = getRequirementGroups()
    .flatMap((group) => group.requirements)
    .filter((entry) => entry.status === "active").length;

  const trophyCount = getTrophies().filter(
    (trophy) => trophy.status === "active",
  ).length;

  const atlasItemCount = itemCount(getAllGroups());

  // How many missions the tracker actually counts, via the same path the
  // tracker takes, so the two can never disagree.
  const confirmedMissionCount = computeCompletion(
    toSlimGroups(missions),
    new Set<string>(),
  ).requiredEffectiveTotal;

  /*
   * How many catalogue items move the homepage percentage.
   *
   * Equal to confirmedMissionCount today, because every required item in the
   * catalogue happens to be a mission — the other 26 are 16 optional
   * activities and 10 missions nobody can confirm. Deriving it separately
   * anyway: the moment a collectible becomes required those two numbers
   * diverge, and reusing the mission figure would then be quietly wrong on
   * the homepage, which is the worst place for it.
   *
   * Totals do not depend on what is ticked, so an empty set is the right
   * input here and the server can compute it.
   */
  const catalogueCounted = computeCompletion(
    allGroups,
    new Set<string>(),
  ).requiredEffectiveTotal;

  const systems: SystemCard[] = [
    {
      href: "/gta-6-100-percent-completion",
      label: "Official in-game 100%",
      count: requirementCount,
      unit: "requirements",
      // Was "the checklist the game itself scores you against", which claims
      // we know what the game does. We know what three guides agree it does.
      what: "What three guides agree the game counts toward 100%.",
    },
    {
      href: "/catalogue",
      label: "Atlas catalogue",
      count: atlasItemCount,
      unit: "tracked items",
      // Names the subset the meter below counts. The card and the meter were
      // both labelled "Atlas catalogue" with different numbers, which read as
      // a contradiction even though 117 = 91 + 16 + 10 exactly.
      what: `Everything we can name and verify, which is more than 100% asks for. ${catalogueCounted} of them count toward the percentage below.`,
    },
    {
      href: "/trophies",
      label: "Trophies",
      count: trophyCount,
      unit: "trophies",
      what: "Platform trophies and achievements, scored separately again.",
    },
  ];

  const database: DatabaseEntry[] = [
    {
      href: "/missions",
      title: "Missions",
      icon: "list",
      // Computed with the same function the tracker uses, not typed in. The
      // homepage said 101 and the tracker said 91, which read as a bug; it is
      // really "101 missions exist, 91 are confirmed as counting".
      blurb: `All ${itemCount(missions)} story missions by chapter. ${confirmedMissionCount} are confirmed as counting toward 100%; the rest are unconfirmed and stay out of the percentage.`,
      count: itemCount(missions),
    },
    {
      href: "/collectibles",
      title: "Collectibles",
      icon: "cards",
      blurb: "Every discovery category and what each one needs.",
      count: collectibles.length,
      unit: "categories",
    },
    {
      href: "/activities",
      title: "Activities",
      icon: "flag",
      blurb: "Races, sports, stunts and the rest of the side content.",
      count: itemCount(activities),
    },
    {
      href: "/catalogue",
      title: "Catalogue",
      icon: "car",
      blurb: "Vehicles, animals and weapons, with the totals that are agreed.",
      count: catalogue.length,
      unit: "groups",
    },
    {
      href: "/trophies",
      title: "Trophies",
      icon: "trophy",
      blurb: "All trophies with grades, hidden ones kept hidden until asked.",
      count: trophyCount,
    },
    {
      href: "/missables",
      title: "Missables",
      icon: "warning",
      blurb: "What you can lock yourself out of, and what you cannot.",
      count: null,
    },
  ];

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
    <>
      <Hero />

      <Container width="content">
        {/* Returning visitors come back to carry on, so their own progress
            sits above the marketing. First-timers see nothing here. */}
        <div className="pt-8">
          <ContinueCard allGroups={allGroups} />
          <BackupReminder contentVersion={manifest.contentVersion} />
        </div>

        <ThreeSystems cards={systems} />

        <Overview allGroups={allGroups} cards={cards} />

        <DatabaseGrid entries={database} />

        <MapPreview
          landmarkCount={landmarkSummary.points}
          markerCount={getPublicMarkers().length}
        />

        {/* Changelog supplies its own "Recently updated" heading, so this
            section deliberately has no wrapper heading of its own. */}
        <div className="mt-10">
          <WhatsNew
            changes={getRecentChanges()}
            contentVersion={manifest.contentVersion}
          />
          {/* Three, not ten. The full history is a page of its own. */}
          <Changelog entries={getChangelog()} limit={3} showAllLink />
        </div>

        <div className="mt-10">
          <DataPanel contentVersion={manifest.contentVersion} />
        </div>

        <RelatedCategories categories={collectibles} />
        <MethodologySummary />
        <LastVerified updatedAt={manifest.updatedAt} />

        <JsonLd data={webApplicationJsonLd(DESCRIPTION)} />
      </Container>
    </>
  );
}
