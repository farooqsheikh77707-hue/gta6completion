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
      <p className="mt-2 text-sm text-muted">
        Story missions grouped by chapter. Spoiler-free mode hides names until
        you check a mission off or reveal it yourself.
      </p>

      {/*
       * Why two numbers appear on this page.
       *
       * The list holds 101 missions and the counter says 91, because ten are
       * classified differently by different guides and are deliberately left
       * out of the percentage rather than quietly counted. Both figures are
       * right; without a line saying so they look like an error, which on a
       * completion site is the fastest way to lose a reader.
       */}
      <p className="mt-2 mb-5 text-sm text-muted">
        <strong className="text-ink">
          {missions.flatMap((chapter) => chapter.items).length} missions listed,{" "}
          {
            missions
              .flatMap((chapter) => chapter.items)
              .filter((m) => m.requiredFor100 === true).length
          }{" "}
          counted toward 100%.
        </strong>{" "}
        The difference is{" "}
        {
          missions
            .flatMap((chapter) => chapter.items)
            .filter((m) => m.requiredFor100 === null).length
        }{" "}
        missions that guides classify differently — some call them story
        missions, others side jobs. They are listed and tickable, but left out
        of the percentage instead of being counted on a guess.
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

      {/*
       * Why this is here at all.
       *
       * Researching player discussion in English, Russian and Chinese, the
       * dominant problem was not strategy — it was missions that will not
       * start or will not progress. Not one competitor mission guide addresses
       * it, and none of them names a game version anywhere on the page.
       *
       * We already document the waiting mechanics mission by mission, so this
       * is the part that joins them up: most "stuck" missions are a mission
       * waiting for a phone call or for in-game time to pass, and the rest
       * have known fixes.
       */}
      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          A mission will not start, or will not progress
        </h2>
        <p className="mt-2 text-muted">
          Usually nothing is broken. Several missions do not begin until a
          contact rings you, and a few need in-game time to pass first — so
          there is no marker to drive to yet. Sleeping advances the clock, and
          you can often phone the contact yourself instead of waiting.
        </p>
        <dl className="mt-3 space-y-2 text-muted">
          <div>
            <dt className="font-medium text-ink">Update the game first</dt>
            <dd>
              Rockstar&rsquo;s 01.002.002 on PS5 and 1.0.2.2 on Xbox Series X|S
              fixes a bug that left players waiting on a story phone call that
              never arrived. If a call never came, install it before loading
              your save again.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-ink">
              Restart the console fully, not rest mode
            </dt>
            <dd>
              Rest mode and Quick Resume can restore the broken state along with
              everything else. Close the game and restart the machine.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-ink">
              Load a manual save, not the autosave
            </dt>
            <dd>
              An autosave can carry a stuck state forward, so go back to a
              manual save from before the previous mission. This is the reason
              to keep one per chapter.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-ink">Check your phone</dt>
            <dd>
              A mission may be waiting on a call, a message or a payment landing
              rather than on anything you do in the world.
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-muted">
          Reported softlocks with no fix yet: an early Lucia bank mission that
          will not progress after you leave the bank, control staying on Lucia
          in Chapter 3 after the Kelly County missing-persons case, and Lucia
          remaining handcuffed after an arrest when the pair have split onto
          separate bikes. If none of the above clears it, Rockstar Support wants
          the mission name, your platform and the exact point it stops.
        </p>
      </section>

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
