import type { Metadata } from "next";
import Link from "next/link";

import { BackupReminder } from "@/components/BackupReminder";
import { DataPanel } from "@/components/DataPanel";
import { JourneyPanel } from "@/components/JourneyPanel";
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
  CardsFeature,
  DatabaseFreshness,
  DatabaseGrid,
  Hero,
  MapPreview,
  ThreeSystems,
} from "@/components/Home";
import type {
  DatabaseEntry,
  DatasetRow,
  MapFilter,
  SystemCard,
} from "@/components/Home";
import { cardTotals, skipPlan } from "@/lib/cards";
import { mapFilterLinks } from "@/lib/map-filters";
import {
  getActivityGroups,
  getAllGroups,
  getCards,
  getCardSets,
  getCatalogueGroups,
  getChangelog,
  getCollectibleGroups,
  getManifest,
  getMissionGroups,
  getPublicMarkers,
  getRecentChanges,
  getRequirementGroups,
  getSources,
  getTrophies,
  toSlimGroups,
} from "@/lib/content";
import landmarkSummary from "@/lib/landmark-summary.json";
import { JsonLd } from "@/components/JsonLd";
import { computeCompletion } from "@/lib/completion";
import {
  buildPageMetadata,
  formatDate,
  homeTitle,
  webApplicationJsonLd,
} from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";
import { ExploreLinks } from "@/components/ExploreLinks";
import { PostList } from "@/components/PostList";
import { getAllPosts } from "@/lib/posts";
import { formatCount } from "@/lib/locale";
import { collectiblePath, PATHS } from "@/lib/paths";
import { displayName } from "@/lib/display-name";
import type { ItemBrief, VersionChanges } from "@/lib/content-core";
import { fill, ui } from "@/lib/ui";

const COPY = ui.home;

/*
 * 152 characters, inside the ~155 a Spanish result shows before it clips.
 * Leads with "Seguimiento del 100% de GTA 6" because that is the phrase the
 * Spanish results use, and names "gratis y sin registro" early: those two are
 * what separate this from every other checklist on the first page.
 */
const DESCRIPTION =
  "Seguimiento del 100% de GTA 6, gratis y sin registro. Marca misiones, coleccionables y actividades, y mira cómo sube tu porcentaje mientras juegas.";

export const metadata: Metadata = buildPageMetadata({
  title: homeTitle(getManifest().updatedAt),
  description: DESCRIPTION,
  path: PATHS.home,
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


/** A category or chapter name as the content stores it, in Spanish. */
function groupLabel(name: string): string {
  return displayName(name.replace(/^Chapter (\d+):/, "Capítulo $1:"));
}

/**
 * The "what's new" briefs with their group names in Spanish. Done here, on
 * the server, so the client panel does not have to ship the whole name
 * dictionary. The spoiler placeholder starts with the same group name, so it
 * gets the same treatment.
 */
function localiseBrief(brief: ItemBrief): ItemBrief {
  const groupName = groupLabel(brief.groupName);
  const prefix = `${brief.groupName} · `;
  return {
    ...brief,
    groupName,
    placeholder: brief.placeholder.startsWith(prefix)
      ? `${groupName} · ${brief.placeholder.slice(prefix.length)}`
      : brief.placeholder,
  };
}

function localiseChanges(changes: VersionChanges[]): VersionChanges[] {
  return changes.map((change) => ({
    ...change,
    added: change.added.map(localiseBrief),
    verified: change.verified.map(localiseBrief),
  }));
}

export default function HomePage() {
  const manifest = getManifest();
  const missions = getMissionGroups();
  const collectibles = getCollectibleGroups();
  const activities = getActivityGroups();
  const catalogue = getCatalogueGroups();
  const allGroups = toSlimGroups(getAllGroups());
  const latestPosts = getAllPosts().slice(0, 4);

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
   * catalogue happens to be a mission — the other 26 are 17 optional
   * items and 9 missions nobody can confirm. Deriving it separately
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

  /*
   * The card figures, derived through the same helpers the card pages use.
   *
   * Nothing here is typed in: the homepage quoting "480" while /cartas derives
   * a different number from the data is exactly the kind of drift this file's
   * header warns about, and the short-route figure is arithmetic on the set
   * sizes rather than a remembered 372.
   */
  const cardData = getCards();
  const cardSets = getCardSets();
  const cardFigures = cardTotals(cardSets);
  const cardRoute = skipPlan(cardSets, 15);

  const systems: SystemCard[] = [
    {
      href: PATHS.completion,
      label: COPY.systemOfficial,
      count: requirementCount,
      unit: COPY.systemOfficialUnit,
      /*
       * "Lo que tres guías coinciden en que el juego cuenta" — not "lo que el
       * juego cuenta". The English was changed for the same reason: we know
       * what three guides agree on, not what the game does. Spanish makes the
       * slip easier, because "comprobado" and "confirmado" are everyday words
       * here, so the agreement wording has to stay explicit.
       */
      what: COPY.systemOfficialWhat,
    },
    {
      href: PATHS.catalogue,
      label: COPY.systemCatalogue,
      count: atlasItemCount,
      unit: COPY.systemCatalogueUnit,
      // Names the subset the meter below counts. The card and the meter were
      // both labelled "Atlas catalogue" with different numbers, which read as
      // a contradiction even though 117 = 91 + 17 + 9 exactly.
      what: fill(COPY.systemCatalogueWhat, {
        counted: formatCount(catalogueCounted),
      }),
    },
    {
      href: PATHS.trophies,
      label: COPY.systemTrophies,
      count: trophyCount,
      unit: COPY.systemTrophiesUnit,
      what: COPY.systemTrophiesWhat,
    },
  ];

  const database: DatabaseEntry[] = [
    {
      href: PATHS.missions,
      title: COPY.dbMissions,
      icon: "list",
      // Computed with the same function the tracker uses, not typed in. The
      // homepage said 101 and the tracker said 91, which read as a bug; it is
      // really "101 missions exist, 91 are confirmed as counting".
      blurb: fill(COPY.dbMissionsBlurb, {
        total: formatCount(itemCount(missions)),
        confirmed: formatCount(confirmedMissionCount),
      }),
      count: itemCount(missions),
    },
    {
      href: PATHS.collectibles,
      title: COPY.dbCollectibles,
      icon: "cards",
      blurb: COPY.dbCollectiblesBlurb,
      count: collectibles.length,
      unit: COPY.dbCollectiblesUnit,
    },
    {
      href: PATHS.cards,
      title: COPY.dbCards,
      icon: "cards",
      blurb: COPY.dbCardsBlurb,
      count: cardFigures.cards,
    },
    {
      href: PATHS.activities,
      title: COPY.dbActivities,
      icon: "flag",
      blurb: COPY.dbActivitiesBlurb,
      count: itemCount(activities),
    },
    {
      href: PATHS.catalogue,
      title: COPY.dbCatalogue,
      icon: "car",
      blurb: COPY.dbCatalogueBlurb,
      count: catalogue.length,
      unit: COPY.dbCatalogueUnit,
    },
    {
      href: PATHS.trophies,
      title: COPY.dbTrophies,
      icon: "trophy",
      blurb: COPY.dbTrophiesBlurb,
      count: trophyCount,
    },
    {
      href: PATHS.missables,
      title: COPY.dbMissables,
      icon: "warning",
      blurb: COPY.dbMissablesBlurb,
      count: null,
    },
  ];

  /*
   * What each dataset holds and when it was last rebuilt.
   *
   * Every date here is generated: `builtAt` is written by build-cards.ts and
   * build-landmarks.ts when they run, and the manifest date by the content
   * release. None of it is a figure anybody has to remember to update, which
   * is the only kind of freshness claim worth making.
   */
  const datasets: DatasetRow[] = [
    {
      href: PATHS.cards,
      name: COPY.datasetCards,
      size: fill(COPY.datasetCardsSize, {
        cards: formatCount(cardFigures.cards),
        sets: formatCount(cardFigures.sets),
      }),
      freshness: formatDate(cardData.builtAt),
      /*
       * "respaldadas por tres guías o más" is the agreement vocabulary, kept
       * clear of "comprobadas" and "confirmadas". Those two words belong to
       * the verification badges, and in Spanish they are near-synonyms of
       * each other — see lib/agreement.ts for why they never mix.
       */
      evidence: fill(COPY.datasetCardsEvidence, {
        threePlus: formatCount(cardFigures.threePlus),
        conflicts: formatCount(cardFigures.conflicts),
      }),
    },
    {
      href: PATHS.map,
      name: COPY.datasetMap,
      size: fill(COPY.datasetMapSize, {
        count: formatCount(landmarkSummary.points),
      }),
      freshness: formatDate(landmarkSummary.builtAt),
      evidence: fill(COPY.datasetMapEvidence, {
        count: formatCount(landmarkSummary.doubted),
      }),
    },
    {
      href: PATHS.catalogue,
      name: COPY.datasetItems,
      size: fill(COPY.datasetItemsSize, {
        items: formatCount(atlasItemCount),
        requirements: formatCount(requirementCount),
      }),
      freshness: formatDate(manifest.updatedAt),
      evidence: fill(COPY.datasetItemsEvidence, {
        count: formatCount(getSources().length),
      }),
    },
  ];

  const mapFilters: MapFilter[] = mapFilterLinks();

  const cards: OverviewCard[] = [
    {
      href: PATHS.missions,
      title: COPY.overviewMissions,
      groupIds: missions.map((group) => group.id),
    },
    {
      href: PATHS.collectibles,
      title: COPY.overviewCollectibles,
      groupIds: collectibles.map((group) => group.id),
    },
    {
      href: PATHS.activities,
      title: COPY.overviewActivities,
      groupIds: activities.map((group) => group.id),
    },
    ...collectibles.map((group) => ({
      href: collectiblePath(group.slug),
      title: displayName(group.name),
      groupIds: [group.id],
    })),
  ].filter((card) =>
    /*
     * A tile with no tracked items can only ever read "0% · nada
     * confirmado". The collectible categories carry guides but no item
     * lists yet, so the home page showed a row of those, one of them
     * "Collectible Card Sets" at 0% a few lines above "480 cartas", which
     * the card tracker counts separately. A tile comes back on its own as
     * soon as its category has items to tick.
     */
    allGroups.some(
      (group) =>
        card.groupIds.includes(group.id) &&
        group.items.some((item) => item.status === "active"),
    ),
  );

  return (
    <>
      <Hero
        stats={[
          {
            value: itemCount(missions),
            label: COPY.heroStatMissions,
            href: PATHS.missions,
          },
          {
            value: cardFigures.cards,
            label: COPY.heroStatCards,
            href: PATHS.cards,
          },
          {
            value: landmarkSummary.points,
            label: COPY.heroStatPlaces,
            href: PATHS.map,
          },
        ]}
      />

      <Container width="content">
        {/* The first thing under the hero, for both kinds of visitor: where
            a returning one left off, or what a new one does first. It used
            to be a thin "continue" link that first-timers never saw, which
            left the most prominent slot on the page empty for everybody
            arriving from a search. */}
        <div className="pt-8">
          <JourneyPanel allGroups={allGroups} places={landmarkSummary.points} />
          <div className="mt-4">
            <BackupReminder contentVersion={manifest.contentVersion} />
          </div>
        </div>

        <DatabaseGrid entries={database} />

        <CardsFeature
          cards={cardFigures.cards}
          sets={cardFigures.sets}
          threePlus={cardFigures.threePlus}
          two={cardFigures.two}
          one={cardFigures.one}
          shortRoute={cardRoute.cheapestCards}
        />


        <ThreeSystems cards={systems} />

        <Overview allGroups={allGroups} cards={cards} />


        <MapPreview
          landmarkCount={landmarkSummary.points}
          markerCount={getPublicMarkers().length}
          filters={mapFilters}
        />

        {/* Changelog supplies its own "Recently updated" heading, so this
            section deliberately has no wrapper heading of its own. */}
        <div className="mt-10">
          <WhatsNew
            changes={localiseChanges(getRecentChanges())}
            contentVersion={manifest.contentVersion}
          />
          {/* Three, not ten. The full history is a page of its own. */}
          <Changelog entries={getChangelog()} limit={3} showAllLink />
        </div>

        <DatabaseFreshness rows={datasets} />

        <div className="mt-10">
          <DataPanel contentVersion={manifest.contentVersion} />
        </div>

        <RelatedCategories categories={collectibles} />
        <ExploreLinks heading="Guías para llegar al 100%" links={COMPLETION_GUIDES} />

        {/* The newest guides and news, so a returning reader sees what is
            new without opening the menu. Nothing renders until there is a
            post to show. */}
        {latestPosts.length > 0 ? (
          <section className="mt-10">
            <h2 className="text-section">Últimas guías y noticias</h2>
            <PostList posts={latestPosts} showKind />
            <p className="prose-links mt-3 text-sm">
              <Link href={PATHS.guides}>Todas las guías</Link>
              {" · "}
              <Link href={PATHS.news}>Todas las noticias</Link>
            </p>
          </section>
        ) : null}

        <MethodologySummary />
        <LastVerified updatedAt={manifest.updatedAt} />

      {/*
        The home page's own node, plus the tracker as an application.

        Two scripts rather than one because they are two different things: the
        WebPage is this document, and the WebApplication is the tool the
        document is primarily for. `webApplicationJsonLd` carries
        `mainEntityOfPage` pointing at the @id below, so the pair is joined
        rather than merely adjacent — and that reference is why the WebPage
        node has to exist at all.

        A one-crumb trail: `pageGraphJsonLd` emits the WebPage and skips the
        BreadcrumbList, because a breadcrumb listing only the home page is a
        list of where you already are.
      */}
        <JsonLd
          data={pageGraphJsonLd(
            [{ name: ui.nav.links.home, path: PATHS.home }],
            {
              description: DESCRIPTION,
              dateModified: manifest.updatedAt,
            },
          )}
        />
        <JsonLd data={webApplicationJsonLd(DESCRIPTION)} />
      </Container>
    </>
  );
}

/* Guides the link audit found too few pages pointing at. */
const COMPLETION_GUIDES = [
  {
    href: PATHS.stuckAt99,
    label: "¿Atascado en el 99%?",
    note: "Mete tus cifras del juego y mira qué requisito te falta.",
  },
  {
    href: PATHS.trueCompletion,
    label: "100% oficial vs. completado real",
    note: "Qué significa cada cifra y qué queda fuera del contador.",
  },
  {
    href: PATHS.whatNext,
    label: "Qué hacer ahora",
    note: "Tu siguiente paso según tu progreso, empezando por lo que se pierde.",
  },
  {
    href: PATHS.cardsMostValuable,
    label: "Las cartas más valiosas",
    note: "Por cuánto se venden las repetidas en la casa de empeños.",
  },
  {
    href: PATHS.catalogue,
    label: "Vehículos, animales y armas",
    note: "Cuántos hay y cuántos pide de verdad cada requisito.",
  },
];
