import { PATHS } from "@/lib/paths";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { VerificationBadge } from "@/components/Badge";
import { Container } from "@/components/Container";
import { HeistChainDiagram } from "@/components/HeistChainDiagram";
import { LandmarkPhoto } from "@/components/LandmarkPhoto";
import { MissionImages } from "@/components/MissionImages";
import { MissionLocator, missionLocations } from "@/components/MissionLocator";
import { MissionShape, missionShape } from "@/components/MissionShape";
import { missionImages } from "@/lib/mission-images";
import { LastVerified } from "@/components/InfoSections";
import { Faq, type FaqEntry } from "@/components/Faq";
import { ExploreLinks, type ExploreLink } from "@/components/ExploreLinks";
import { findRegion, regionIsIndexable, regionSlugFor } from "@/lib/regions-content";
import { JsonLd } from "@/components/JsonLd";
import { VideoEmbed } from "@/components/VideoEmbed";
import { MissionWalkthrough } from "@/components/MissionWalkthrough";
import { getManifest, getMissionGroups, getTrophies } from "@/lib/content";
import {
  findMission,
  missionPageIsIndexable,
  missionSlug,
  missionVideo,
  missionsWithPages,
  nextInChapter,
} from "@/lib/missions";
import { missionName, missionTitleName } from "@/lib/mission-names";
import { buildPageMetadata } from "@/lib/seo";
import { cx } from "@/lib/cx";
import { fill, ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

type RouteParams = { slug: string };

export function generateStaticParams(): RouteParams[] {
  return missionsWithPages(getMissionGroups()).map(({ mission }) => ({
    slug: missionSlug(mission.id),
  }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { slug } = await params;
  const found = findMission(getMissionGroups(), slug);

  if (!found) return { title: ui.notFound.title, robots: { index: false } };

  const { mission, chapter } = found;

  return buildPageMetadata({
    title: missionPageTitle(mission),
    /*
     * The spoiler-free summary doubles as the description, because it is
     * written for exactly the moment a search result is read: what kind of
     * mission is this and what am I in for. The template it replaced said the
     * same thing on all 101 pages, which is worth nothing in a snippet.
     * It opens with the mission's name, because a snippet that never names
     * the mission reads as belonging to some other page.
     */
    description: mission.hint
      ? `Guía de ${missionName(mission)} en GTA 6. ${mission.hint} Paso a paso, con fuentes y sin spoilers.`
      : `Cómo completar ${missionName(mission)} en GTA 6, paso a paso. Forma parte del ${chapter.name}, con lo que la desbloquea y lo que desbloquea.`,
    path: `${PATHS.missions}/${missionSlug(mission.id)}`,
    indexable: missionPageIsIndexable(mission),
  });
}

export default async function MissionPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { slug } = await params;
  const found = findMission(getMissionGroups(), slug);

  if (!found) notFound();

  const { mission, chapter } = found;
  const manifest = getManifest();
  const next = nextInChapter(chapter, mission);
  const walkthrough = mission.walkthrough;
  const video = missionVideo(mission.id);
  const manifestImages = missionImages(mission.id);

  /*
   * The mission immediately before this one, and what has to be done first.
   *
   * Benchmarking: PowerPyx carries prev/next links and a "Requirement: finish
   * X" line; GTABase carries neither, and its related-articles block is not
   * story order at all. We have the prerequisite edges, and since the lists
   * are now sorted by them, prev/next here is genuinely the play order rather
   * than a guess.
   */
  const index = chapter.items.findIndex((item) => item.id === mission.id);
  const previous = index > 0 ? chapter.items[index - 1] : null;
  const needsFirst = (walkthrough?.unlockedBy ?? [])
    .map((id) => chapter.items.find((item) => item.id === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  /*
   * The trophy this mission earns, matched off the trophy's own requirement.
   *
   * Worth doing because GTABase's table of contents links to a #trophies
   * section that does not exist on the page, and PowerPyx lists "Reward: None"
   * with no trophy field at all. Both promise this and neither delivers it.
   */
  const trophies = getTrophies().filter(
    (trophy) =>
      trophy.status === "active" &&
      (trophy.requirement ?? "")
        .toLowerCase()
        .includes(mission.name.toLowerCase()),
  );

  // What this mission opens, by name, wherever in the story it sits.
  const allMissions = getMissionGroups().flatMap((group) => group.items);
  const unlockedNames = (walkthrough?.unlocks ?? [])
    .map((id) => allMissions.find((item) => item.id === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map((item) => missionName(item));

  return (
    <Container width="reading">
      <nav className="pt-6 text-xs text-muted">
        <Link href={PATHS.missions} className="hover:text-ink">
          {ui.nav.links.missions}
        </Link>{" "}
        · {chapter.name}
      </nav>

      <h1 className="mt-2 text-page-title">
        {missionTitleName(mission)}: guía de la misión de GTA 6
      </h1>

      {/*
       * The spoiler-free summary, and it sits here rather than below the facts
       * box because of what it is for: someone deciding whether they have the
       * time and the loadout for this mission right now. That answer should be
       * the first thing on the page, not the fourth.
       *
       * It says what kind of job this is — a drive, a stealth section, a
       * fifty-minute marathon, a cutscene with nothing to fail — and never
       * what happens in it.
       */}
      {mission.hint ? (
        <p className="mt-2 text-[15px] leading-relaxed text-ink/90">
          {mission.hint}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <VerificationBadge status={mission.verification.status} />
        {mission.character ? (
          <span className="text-xs text-muted">
            Juegas con {characterName(mission.character)}
          </span>
        ) : null}
      </div>

      {/* Facts first: what you need before you start. Unknown fields are
          left out rather than shown as blanks — an empty row tells a reader
          nothing and makes the page look unfinished. */}
      <dl className="mt-5 grid gap-x-6 gap-y-2 rounded-card border border-line bg-surface p-4 text-sm sm:grid-cols-2">
        <Fact label="Capítulo">{chapter.name}</Fact>
        {realGiver(mission.giver) ? (
          <Fact label="Te la da">{realGiver(mission.giver)}</Fact>
        ) : null}
        {mission.region ? <Fact label="Empieza en">{mission.region}</Fact> : null}
        {mission.character ? (
          <Fact label="Personaje">{characterName(mission.character)}</Fact>
        ) : null}
        {mission.requiredFor100 !== null ? (
          <Fact label="Cuenta para el 100%">
            {mission.requiredFor100 ? "Sí" : "No"}
          </Fact>
        ) : null}
        {needsFirst.length > 0 ? (
          <Fact label="Antes, completa">
            {needsFirst.map((item, i) => (
              <span key={item.id}>
                {i > 0 ? " y " : ""}
                <Link
                  href={`${PATHS.missions}/${missionSlug(item.id)}`}
                  className="text-accent hover:underline"
                >
                  {missionName(item)}
                </Link>
              </span>
            ))}
          </Fact>
        ) : null}
        {trophies.length > 0 ? (
          <Fact label="Trofeo">
            {trophies.map((trophy, i) => (
              <span key={trophy.id}>
                {i > 0 ? ", " : ""}
                {trophy.name} ({ui.trophies.tier[trophy.tier]})
              </span>
            ))}
          </Fact>
        ) : null}
      </dl>

      {/*
       * The one thing on this page a reader cannot afford to scroll past.
       *
       * It was already in the data and rendered on the checklist and the
       * missables page, but not here — which is the page someone opens when
       * they are about to play the mission. GTABase puts its point-of-no-return
       * warning above the walkthrough and that is the right place for it.
       */}
      {mission.missable ? (
        <aside
          className={cx(
            "mt-5 rounded-card border-l-4 p-4 text-sm",
            mission.missable.permanent === true
              ? "border-danger bg-danger/5"
              : "border-warn bg-warn/5",
          )}
        >
          <h2 className="font-semibold">
            {mission.missable.permanent === true
              ? "Haz esto antes de empezar: no tiene vuelta atrás"
              : mission.missable.permanent === null
                ? "Haz esto antes de empezar: las guías no coinciden en si es definitivo"
                : "Conviene hacerlo antes de empezar"}
          </h2>
          <p className="mt-1.5">{mission.missable.doBefore}</p>
          <p className="mt-2 text-muted">
            Se cierra con{" "}
            <strong className="text-ink">
              {mission.missable.lockedAfterLabel ?? mission.missable.lockedAfter}
            </strong>
            .
            {mission.missable.alternative
              ? ` ${mission.missable.alternative}`
              : ""}
          </p>
          {mission.missable.dispute ? (
            <p className="mt-2 border-l-2 border-disputed pl-3 text-muted">
              {mission.missable.dispute}
            </p>
          ) : null}
          <Link
            href="/que-se-puede-perder"
            className="mt-2 inline-block font-medium text-accent hover:underline"
          >
            Todo lo que puedes perderte, y cuánto respaldo tiene cada aviso →
          </Link>
        </aside>
      ) : (
        /* Nothing is lost at this mission, which is worth saying rather than
           leaving the reader to wonder — and the full list is one click away. */
        <p className="mt-5 text-sm text-muted">
          No se ha reportado nada que se pierda para siempre en esta misión.{" "}
          <Link href="/que-se-puede-perder" className="font-medium text-accent hover:underline">
            Mira qué se puede perder en otras partes →
          </Link>
        </p>
      )}

      {/*
       * Three sources of visual, in priority order, and only ever one of them.
       *
       * 1. The manifest: images somebody has deliberately tied to this mission
       *    and to a step within it, with the licence recorded per image. Where
       *    it covers a mission it beats everything below, so the fallbacks are
       *    skipped — otherwise the same photograph renders twice.
       *
       * 2. The locator map, for missions whose `region` is null but whose
       *    walkthrough names a place the landmark dataset has coordinates for.
       *    These pages used to render nothing at all. A pin on the exact
       *    building also beats a region photo for them: the Vice Beach photo is
       *    a rooftop cocktail bar, which says nothing under a gym mission.
       *
       * 3. The shape strip, for the eight missions that can have none of the
       *    above and cannot honestly be given one — they move between places,
       *    happen on a ship, or are spread across the map. Rather than
       *    inventing a location for them, it draws what we can support: how
       *    long the mission is, where it can be failed, where a choice
       *    sticks. All eight have a null region, so this never takes a
       *    photograph's place; it fills a space that was empty.
       *
       * 4. The region photo, which is what the other eighty-odd pages use.
       */}
      {manifestImages.length > 0 ? (
        <MissionImages
          missionId={mission.id}
          stepHeadings={walkthrough?.steps.map((step) => step.heading) ?? []}
        />
      ) : missionLocations(mission.id).length > 0 ? (
        <MissionLocator
          missionId={mission.id}
          stepHeadings={walkthrough?.steps.map((step) => step.heading) ?? []}
        />
      ) : missionShape(mission.id) ? (
        <MissionShape
          missionId={mission.id}
          stepHeadings={walkthrough?.steps.map((step) => step.heading) ?? []}
        />
      ) : (
        <LandmarkPhoto
          region={mission.region}
          context={`transcurre ${missionName(mission)}`}
          priority
        />
      )}

      {/*
       * The region map was removed from here on 23 November.
       *
       * It rendered the whole state at zoom 0, which is mostly ocean, with
       * the region as a small outlined square. It was correctly licensed,
       * correctly attributed and geometrically honest, and it helped nobody:
       * you could not see what the place looked like, or where it sat
       * relative to anything you would recognise. I checked everything about
       * it except whether a reader got anything from it.
       *
       * The component is kept because the idea is sound at the right zoom —
       * a crop showing actual streets would be useful. It stays out of the
       * page until it is that.
       */}

      {walkthrough ? (
        <div className="mt-6">
          <MissionWalkthrough walkthrough={walkthrough} missionName={missionName(mission)} />
        </div>
      ) : (
        <p className="mt-6 rounded-card border border-line bg-surface p-4 text-sm text-muted">
          Todavía no hay guía escrita para esta misión.
        </p>
      )}

      {video ? (
        <VideoEmbed
          videoId={video.videoId}
          title={video.title}
          creator={video.creator}
          chapters={video.chapters}
        />
      ) : null}

      {/* Disagreements between guides are published, not resolved silently.
          On a walkthrough this is practical rather than academic: knowing
          two guides name the shop differently stops you hunting for the
          wrong one. */}
      {walkthrough && (walkthrough.evidence?.conflicts.length ?? 0) > 0 ? (
        <section className="mt-8 text-sm">
          <h2 className="text-base font-semibold">En qué no coinciden las guías</h2>
          <ul className="mt-2 space-y-2">
            {walkthrough.evidence?.conflicts.map((conflict) => (
              <li
                key={conflict}
                className="border-l-2 border-disputed pl-3 text-muted"
              >
                {conflict}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Renders itself only on the three missions in the chain, and marks
          which one you are reading. */}
      <HeistChainDiagram currentId={mission.id} />

      {walkthrough && walkthrough.rewards.length > 0 ? (
        <section className="mt-8 text-sm">
          <h2 className="text-base font-semibold">Qué consigues</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
            {walkthrough.rewards.map((reward) => (
              <li key={reward}>{reward}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Both directions, because a reader who lands here from search is as
          likely to want the mission before as the one after. */}
      {previous || next ? (
        <nav className="mt-8 flex flex-wrap justify-between gap-3 border-t border-line pt-4 text-sm">
          {previous ? (
            <Link
              href={`${PATHS.missions}/${missionSlug(previous.id)}`}
              className="font-medium text-accent hover:underline"
            >
              ← {missionName(previous)}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link
              href={`${PATHS.missions}/${missionSlug(next.id)}`}
              className="text-right font-medium text-accent hover:underline"
            >
              {missionName(next)} →
            </Link>
          ) : null}
        </nav>
      ) : null}

      {/* Benchmarking found the ranking pages carry FAQPage here and we did
          not. Every question is built from this mission's own record and is
          left out when the record has nothing to say, so no answer repeats
          on another page. The questions every page used to share (how long,
          can it fail, does it count, do I need an account) answered the same
          way 101 times, which is the templated pattern Google's scaled
          content policy describes, and they are gone. */}
      <ExploreLinks links={missionExploreLinks(mission.region)} />

      <Faq path={`${PATHS.missions}/${missionSlug(mission.id)}`}
        entries={missionFaq({
          name: missionName(mission),
          giver: realGiver(mission.giver),
          character: mission.character ? characterName(mission.character) : null,
          before: needsFirst.map((item) => missionName(item)),
          unlocks: unlockedNames,
          doBefore: mission.missable?.doBefore ?? null,
          trophies: trophies.map(
            (trophy) => `${trophy.name} (${ui.trophies.tier[trophy.tier]})`,
          ),
        })}
        heading={fill(ui.common.questionsAbout, { name: missionName(mission) })}
        structured={missionPageIsIndexable(mission)}
      />

      <p className="mt-4 text-sm">
        <Link href={PATHS.missions} className="font-medium hover:text-accent">
          ← Todas las misiones y tu progreso
        </Link>
      </p>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: ui.nav.links.missions, path: PATHS.missions },
          {
            name: missionTitleName(mission),
            path: `${PATHS.missions}/${missionSlug(mission.id)}`,
          },
        ])}
      />
    </Container>
  );
}

/**
 * The data uses "None" for a mission nobody hands you, and that word was
 * reaching the page in English. No giver is better shown as no row.
 */
function realGiver(giver: string | null | undefined): string | null {
  return giver && giver !== "None" ? giver : null;
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}

/** Questions answered by this mission's own facts, and only those. */
function missionFaq(facts: {
  name: string;
  giver: string | null;
  character: string | null;
  before: readonly string[];
  unlocks: readonly string[];
  doBefore: string | null;
  trophies: readonly string[];
}): FaqEntry[] {
  const entries: FaqEntry[] = [];
  if (facts.giver && facts.giver !== "La historia") {
    entries.push({
      q: `¿Quién te da ${facts.name} en GTA 6?`,
      a: facts.character
        ? `${facts.giver}. La juegas con ${facts.character}.`
        : `${facts.giver}.`,
    });
  }
  if (facts.before.length > 0) {
    entries.push({
      q: `¿Qué hay que hacer antes de ${facts.name}?`,
      a: `Terminar ${joinNames(facts.before)}.`,
    });
  }
  if (facts.unlocks.length > 0) {
    entries.push({
      q: `¿Qué desbloquea ${facts.name}?`,
      a: `${joinNames(facts.unlocks)}.`,
    });
  }
  if (facts.doBefore) {
    entries.push({
      q: `¿Qué se puede perder en ${facts.name}?`,
      a: facts.doBefore,
    });
  }
  if (facts.trophies.length > 0) {
    entries.push({
      q: `¿Qué trofeo da ${facts.name}?`,
      a: `${joinNames(facts.trophies)}.`,
    });
  }
  return entries;
}

/** The game spells its leads Jason and Lucia; the data stores them lowercase. */
function characterName(id: string): string {
  return id.charAt(0).toUpperCase() + id.slice(1);
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-medium text-ink">{children}</dd>
    </div>
  );
}

/*
 * The title keeps the English name beside the Spanish one when it fits, since
 * many players search the English name. Past 65 characters the search result
 * cuts it, so it drops "paso a paso" first and then the English name.
 */
function missionPageTitle(mission: { id: string; name: string }): string {
  const candidates = [
    `${missionTitleName(mission)} en GTA 6: guía paso a paso`,
    `${missionTitleName(mission)} en GTA 6: guía`,
    `${missionName(mission)} en GTA 6: guía paso a paso`,
  ];
  return candidates.find((title) => title.length <= 65) ?? `${missionName(mission)} en GTA 6: guía`;
}

/*
 * Where a reader goes after a mission guide. The region link comes first when
 * the mission has one with a page of its own: it is the most specific next
 * step, and it is how the smaller region pages get found at all. The rest are
 * the guides a player working through the story reaches for next.
 */
function missionExploreLinks(regionName: string | null): ExploreLink[] {
  const links: ExploreLink[] = [];
  const slug = regionName ? regionSlugFor(regionName) : null;
  const region = slug ? findRegion(slug) : null;
  if (region && regionIsIndexable(region)) {
    links.push({
      href: `${PATHS.regions}/${region.slug}`,
      label: `Dónde transcurre: ${region.name}`,
      note: `Fotos del juego de los sitios con nombre de ${region.name}.`,
    });
  }
  links.push(
    {
      href: PATHS.completion,
      label: "Guía del 100% de GTA 6",
      note: "Todo lo que cuenta para el 100% y en qué orden hacerlo.",
    },
    {
      href: PATHS.map,
      label: "Mapa de GTA 6",
      note: "Sitios, coleccionables y regiones de Leonida en un solo mapa.",
    },
    {
      href: PATHS.trophies,
      label: "Trofeos y logros",
      note: "Qué trofeos dan las misiones y cuáles se pueden perder.",
    },
    {
      href: PATHS.stuckAt99,
      label: "Atascado en el 99%",
      note: "Qué suele faltar cuando el contador no llega al 100%.",
    },
  );
  return links;
}
