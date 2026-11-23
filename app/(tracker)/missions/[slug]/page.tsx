import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { VerificationBadge } from "@/components/Badge";
import { Container } from "@/components/Container";
import { LandmarkPhoto } from "@/components/LandmarkPhoto";
import { LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { VideoEmbed } from "@/components/VideoEmbed";
import { Walkthrough } from "@/components/Walkthrough";
import { getManifest, getMissionGroups } from "@/lib/content";
import {
  findMission,
  missionPageIsIndexable,
  missionPlace,
  missionSlug,
  missionVideo,
  missionsWithPages,
  nextInChapter,
} from "@/lib/missions";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";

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
    description: `How to complete ${mission.name} in GTA 6, step by step. Part of ${chapter.name}, with what unlocks it and what it unlocks.`,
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

  return (
    <Container width="reading">
      <nav className="pt-6 text-xs text-muted">
        <Link href="/missions" className="hover:text-ink">
          Missions
        </Link>{" "}
        · {chapter.name}
      </nav>

      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        GTA 6 {mission.name} walkthrough
      </h1>

      <div className="mt-2 flex flex-wrap items-center gap-2">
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
      </dl>

      {mission.hint ? (
        <p className="mt-4 text-sm text-muted">{mission.hint}</p>
      ) : null}

      {/* A real in-game photo of where the mission happens — the specific
          building where we have one, the region otherwise. */}
      <LandmarkPhoto
        place={missionPlace(mission.id)}
        region={mission.region}
        context={mission.name}
        priority
      />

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
          <Walkthrough walkthrough={walkthrough} itemName={mission.name} />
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

      {next ? (
        <p className="mt-8 text-sm">
          <Link
            href={`/missions/${missionSlug(next.id)}`}
            className="font-medium text-accent hover:underline"
          >
            Next in {chapter.name}: {next.name} →
          </Link>
        </p>
      ) : null}

      <p className="mt-4 text-sm">
        <Link href="/missions" className="font-medium hover:text-accent">
          ← All missions and your progress
        </Link>
      </p>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={breadcrumbJsonLd([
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
