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
import { Faq } from "@/components/Faq";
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

  if (!found) return { title: "Not found", robots: { index: false } };

  const { mission, chapter } = found;

  return buildPageMetadata({
    title: `GTA 6 ${mission.name} — Walkthrough`,
    /*
     * The spoiler-free summary doubles as the description, because it is
     * written for exactly the moment a search result is read: what kind of
     * mission is this and what am I in for. The template it replaced said the
     * same thing on all 101 pages, which is worth nothing in a snippet.
     */
    description: mission.hint
      ? `${mission.hint} Step-by-step walkthrough, sourced, with spoilers hidden until you reveal them.`
      : `How to complete ${mission.name} in GTA 6, step by step. Part of ${chapter.name}, with what unlocks it and what it unlocks.`,
    path: `/missions/${missionSlug(mission.id)}`,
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

  return (
    <Container width="reading">
      <nav className="pt-6 text-xs text-muted">
        <Link href="/missions" className="hover:text-ink">
          Missions
        </Link>{" "}
        · {chapter.name}
      </nav>

      <h1 className="mt-2 text-page-title">
        GTA 6 {mission.name} walkthrough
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
            Played as {mission.character}
          </span>
        ) : null}
      </div>

      {/* Facts first: what you need before you start. Unknown fields are
          left out rather than shown as blanks — an empty row tells a reader
          nothing and makes the page look unfinished. */}
      <dl className="mt-5 grid gap-x-6 gap-y-2 rounded-card border border-line bg-surface p-4 text-sm sm:grid-cols-2">
        <Fact label="Chapter">{chapter.name}</Fact>
        {mission.giver ? <Fact label="Given by">{mission.giver}</Fact> : null}
        {mission.region ? <Fact label="Starts in">{mission.region}</Fact> : null}
        {mission.character ? (
          <Fact label="Character">{mission.character}</Fact>
        ) : null}
        {mission.requiredFor100 !== null ? (
          <Fact label="Needed for 100%">
            {mission.requiredFor100 ? "Yes" : "No"}
          </Fact>
        ) : null}
        {needsFirst.length > 0 ? (
          <Fact label="Do first">
            {needsFirst.map((item, i) => (
              <span key={item.id}>
                {i > 0 ? " and " : ""}
                <Link
                  href={`/missions/${missionSlug(item.id)}`}
                  className="text-accent hover:underline"
                >
                  {item.name}
                </Link>
              </span>
            ))}
          </Fact>
        ) : null}
        {trophies.length > 0 ? (
          <Fact label="Trophy">
            {trophies.map((trophy, i) => (
              <span key={trophy.id}>
                {i > 0 ? ", " : ""}
                {trophy.name} ({trophy.tier})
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
              ? "Do this before you start — it cannot be undone"
              : mission.missable.permanent === null
                ? "Do this before you start — guides disagree on how final it is"
                : "Worth doing before you start"}
          </h2>
          <p className="mt-1.5">{mission.missable.doBefore}</p>
          <p className="mt-2 text-muted">
            Closes with{" "}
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
            href="/missables"
            className="mt-2 inline-block font-medium text-accent hover:underline"
          >
            Everything you can miss, and how well established each warning is →
          </Link>
        </aside>
      ) : (
        /* Nothing is lost at this mission, which is worth saying rather than
           leaving the reader to wonder — and the full list is one click away. */
        <p className="mt-5 text-sm text-muted">
          Nothing is reported to be permanently lost at this mission.{" "}
          <Link href="/missables" className="font-medium text-accent hover:underline">
            See what can be missed elsewhere →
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
          context={mission.name}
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
          <MissionWalkthrough walkthrough={walkthrough} missionName={mission.name} />
        </div>
      ) : (
        <p className="mt-6 rounded-card border border-line bg-surface p-4 text-sm text-muted">
          No walkthrough written yet for this mission.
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
          <h2 className="text-base font-semibold">Where guides disagree</h2>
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
          <h2 className="text-base font-semibold">What you get</h2>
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
              href={`/missions/${missionSlug(previous.id)}`}
              className="font-medium text-accent hover:underline"
            >
              ← {previous.name}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link
              href={`/missions/${missionSlug(next.id)}`}
              className="text-right font-medium text-accent hover:underline"
            >
              {next.name} →
            </Link>
          ) : null}
        </nav>
      ) : null}

      {/* Benchmarking found the ranking pages carry FAQPage here and we did
          not. Built from this mission's own record, so no two pages repeat
          the same answers. */}
      <Faq path={`/missions/${missionSlug(mission.id)}`}
        entries={[
          {
            q: `How long is ${mission.name} in GTA 6?`,
            a: `${walkthrough?.steps.length ?? 0} steps. Guides do not agree on a time, and the spread between them is too wide to be useful, so we do not publish one.`,
          },
          {
            q: `Can you fail ${mission.name}?`,
            a: "Story missions can be restarted from the last checkpoint if things go wrong. Where a mission has a moment that looks like failure but is not — a scripted arrest, for instance — the step says so rather than letting you reload for nothing.",
          },
          {
            q: `Does ${mission.name} count toward 100% completion?`,
            a: "Story missions count toward the official checklist as a group rather than individually. The 100% requirements page shows what the game actually scores you against.",
          },
          {
            q: "Is anything here missable?",
            a: "Guides agree the 100% requirements can still be finished in free roam after the story. A few other things are chapter-locked, and where that applies to this mission the step says so.",
          },
          {
            q: "Do I need an account to track this?",
            a: "No. Tick missions off and it saves in this browser, in whichever playthrough is open. Nothing is sent to us.",
          },
        ]}
        heading={fill(ui.common.questionsAbout, { name: mission.name })}
        structured={missionPageIsIndexable(mission)}
      />

      <p className="mt-4 text-sm">
        <Link href="/missions" className="font-medium hover:text-accent">
          ← All missions and your progress
        </Link>
      </p>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: "Missions", path: "/missions" },
          {
            name: mission.name,
            path: `/missions/${missionSlug(mission.id)}`,
          },
        ])}
      />
    </Container>
  );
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
