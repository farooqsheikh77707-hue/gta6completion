import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { MissableList } from "@/components/MissableList";
import { MissableTimeline } from "@/components/MissableTimeline";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { TrackerControls } from "@/components/Tracker";
import { getMissables, getManifest, getMissionGroups } from "@/lib/content";
import {
  missablesPageIsIndexable,
  summariseMissables,
} from "@/lib/missables";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 Missable Content — What You Can Lose";
const DESCRIPTION =
  "GTA 6 missions cannot be replayed, so some content is lost for that save. Every missable claim here is labelled with how well established it is.";
const PATH = "/missables";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: missablesPageIsIndexable(getMissables()).indexable,
});

export default function MissablesPage() {
  const manifest = getManifest();
  const claims = getMissables();
  const summary = summariseMissables(claims);
  const chapters = getMissionGroups();

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        What you can miss
      </h1>
      <p className="mt-2 text-sm text-muted">
        GTA 6 does not let you replay missions, so anything tied to a mission
        or a chapter can be lost for that save. That is why this page exists —
        and also why it is short.
      </p>

      <p className="mt-2 mb-5 text-sm text-muted">
        A missable warning gets acted on. Someone will replay twenty hours, or
        restart entirely, because of one. So nothing is listed here unless a
        source supports it, and where sources disagree the page says so instead
        of picking the scarier answer.
      </p>

      {summary.total > 0 ? (
        <dl className="mb-5 grid grid-cols-3 gap-2 text-center">
          <Stat label="Permanent" value={summary.permanent} tone="danger" />
          <Stat label="Disputed" value={summary.disputed} tone="warn" />
          <Stat label="Recoverable" value={summary.recoverable} tone="muted" />
        </dl>
      ) : null}

      {/*
       * The list answers "what can I lose". It cannot answer "how long have I
       * got", because "before Tourist Trap" means nothing until you know
       * Tourist Trap is the twentieth of twenty-two. One axis per chapter
       * answers that, and shows the thing a list structurally cannot: where
       * several windows shut on the same mission.
       *
       * Only chapters with two or more warnings get one. A single warning is
       * a sentence, and a chart of one bar is decoration.
       */}
      {chapters.some(
        (chapter) =>
          chapter.items.filter((item) => item.status === "active" && item.missable)
            .length >= 2,
      ) ? (
        <section className="mb-6">
          <h2 className="text-section">
            How long you have, chapter by chapter
          </h2>
          <p className="mt-1 text-sm text-muted">
            Each bar runs from the mission that opens the window to the one that
            shuts it.
          </p>
          {chapters.map((chapter) => (
            <MissableTimeline key={chapter.id} chapter={chapter} />
          ))}
        </section>
      ) : null}

      <TrackerControls />

      <MissableList claims={claims} />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          What is not on this list, and why
        </h2>
        <p className="mt-2 text-muted">
          One guide publishes a much longer list — individual magazines in
          Chapter 1 houses, a motel safehouse, two early collectible cards,
          several optional jobs. We read it on 21 November 2026. It is a single
          source, and it marks some of its own entries as claimed online and
          unverified.
        </p>
        <p className="mt-2 text-muted">
          We have not published those as warnings. A single-sourced claim that
          something is permanently lost is not enough to send someone back
          through a chapter, and our own rule is three agreeing publications
          before a figure is treated as solid. They are recorded as leads to
          re-check, not as facts.
        </p>
        <p className="mt-2 text-muted">
          Two things are well established and worth stating plainly anyway:{" "}
          <strong className="text-ink">missions cannot be replayed</strong>, so
          the final mission is a point of no return for anything you have left
          undone; and <strong className="text-ink">timed side missions</strong>{" "}
          can expire while you do something else.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Nothing on the 100% checklist is reported missable
        </h2>
        <p className="mt-2 text-muted">
          Worth knowing if official completion is what you are chasing: none of
          the{" "}
          <Link
            href="/gta-6-100-por-ciento"
            className="font-medium hover:text-accent"
          >
            35 requirements
          </Link>{" "}
          is reported to be lockable. Most ask for a share rather than all of
          something, which leaves room to skip the awkward ones. The disputed
          warning on this page is about a <em>trophy</em>, which is a separate
          system.
        </p>
      </section>

      <SubmitEvidence
        entityId="missables"
        entityName="the missables list"
        path={PATH}
        contentVersion={manifest.contentVersion}
      />

      {/* Drawn from what this page already establishes, including the
          three-state permanence model it is built on. */}
      <Faq path={PATH}
        entries={[
          {
            q: "Can you miss anything needed for 100% in GTA 6?",
            a: "Guides agree the 35 requirements themselves can still be finished in free roam after the story. What can be missed for good is other content — a few side things tied to a chapter or a character — which is what this page lists.",
          },
          {
            q: "What does 'disputed' mean on this page?",
            a: "It means published guides contradict each other about whether something is permanently missable, and nobody has settled it. Rather than pick a side we show both and mark it disputed, so you can decide how cautious to be.",
          },
          {
            q: "Should I keep separate save files?",
            a: "Yes. GTA 6 has no mission replay, so a manual save at the start and end of each chapter is the only way back if you miss something chapter-locked.",
          },
          {
            q: "Is anything missable in the trophy list?",
            a: "At least one trophy is reported to be at risk, and it is flagged here rather than buried. The 55 trophies are scored separately from the 100% checklist, so a missed trophy does not block 100%.",
          },
          {
            q: "How do you decide something is missable?",
            a: "More than one guide has to state it, and where they disagree it is published as disputed rather than resolved quietly. Nothing is listed here because a single source said so.",
          },
        ]}
        heading="Preguntas sobre lo que se puede perder"
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "Missables", path: PATH }])} />
    </Container>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "danger" | "warn" | "muted";
}) {
  return (
    <div className="rounded-lg border border-line bg-surface px-2 py-2.5">
      <dt className="text-[11px] text-muted/70 uppercase">{label}</dt>
      <dd
        className={
          tone === "danger"
            ? "text-xl font-bold text-danger tabular-nums"
            : tone === "warn"
              ? "text-xl font-bold text-warn tabular-nums"
              : "text-xl font-bold tabular-nums"
        }
      >
        {value}
      </dd>
    </div>
  );
}
