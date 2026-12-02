import type { Metadata } from "next";
import Link from "next/link";

import {
  LastVerified,
  MethodologySummary,
} from "@/components/InfoSections";
import { CompletionStrategyPanel } from "@/components/CompletionStrategy";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { Requirements } from "@/components/Requirements";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { buildStrategy, storyDeadlines } from "@/lib/completion-strategy";
import {
  getAllGroups,
  getManifest,
  getMissables,
  getRequiredMissionIds,
  getRequirementGroups,
  getSources,
} from "@/lib/content";
import { requirementsPageIsIndexable } from "@/lib/indexable";
import { breadcrumbJsonLd, buildPageMetadata, formatDate } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site-config";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 100% Completion Requirements – Full Checklist";
const DESCRIPTION =
  "Every requirement for 100% completion in GTA 6, with the exact quantity each one needs, how many exist in total, and a tracker that remembers how far through each one you are.";
const PATH = "/gta-6-100-percent-completion";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: requirementsPageIsIndexable(getRequirementGroups()).indexable,
});

export default function RequirementsPage() {
  const manifest = getManifest();
  const groups = getRequirementGroups();
  const sources = getSources();

  const total = groups.reduce(
    (acc, group) =>
      acc + group.requirements.filter((r) => r.status === "active").length,
    0,
  );

  const requiredMissionIds = getRequiredMissionIds();

  /*
   * The planning view, derived from the same 35 and changing none of them.
   *
   * `buildStrategy` only reads `required` and `totalAvailable` and sorts;
   * `storyDeadlines` crosses the missable claims with the missions the story
   * requirement depends on, which is the only place a missable claim touches
   * one of the 35 — no item in any requirement-tracked category is missable.
   */
  const strategy = buildStrategy(groups, getAllGroups());
  const deadlines = storyDeadlines(getMissables(), requiredMissionIds);

  return (
    <Container width="content">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        See your GTA 6 100% progress before the game shows it
      </h1>
      {/* Plain words, short sentences. This is the page most people land on,
          and the old version explained our sourcing policy before it
          explained what the page was for. */}
      <p className="mt-2 text-sm text-muted">
        {total > 0
          ? `Every one of the ${total} things GTA 6 counts toward 100%, and how many of each you need. Tick them off as you go. Your progress saves in this browser, with no account.`
          : "The full list of what GTA 6 counts toward 100%, and how many of each you need. We publish a requirement once several guides agree on it."}
      </p>

      <p className="mt-2 mb-5 text-sm text-muted">
        The game hides its own 100% checklist until you finish the story, so
        there is nothing in game to measure yourself against while you play.
        Everything you do still counts. This is somewhere to keep the tally in
        the meantime.{" "}
        <Link href="/stuck-at-99" className="font-medium hover:text-accent">
          Already near the end?
        </Link>
      </p>

      <CompletionStrategyPanel
        strategy={strategy}
        deadlines={deadlines}
        total={total}
      />

      <h2 className="mt-10 text-section font-bold tracking-tight">
        The full checklist
      </h2>
      <p className="mt-1 mb-4 text-sm text-muted">
        All {total} requirements, grouped the way the game groups them. Tick
        as you go — the counts save in this browser.
      </p>

      <Requirements groups={groups} requiredMissionIds={requiredMissionIds} />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Why there is no single percentage here
        </h2>
        <p className="mt-2 text-muted">
          The game weights these requirements internally, and that weighting
          has not been confirmed. Showing a blended &ldquo;you are at
          X%&rdquo; would mean inventing those weights, so this page reports
          how many requirements you have met and how far through each one you
          are. Where a group is reported to carry a share of completion, that
          is shown as reported and used for nothing else.
        </p>
      </section>

      {sources.length > 0 ? (
        <section className="mt-8 text-sm">
          <h2 className="text-base font-semibold">Sources</h2>
          <p className="mt-2 text-muted">
            Requirements here are cross-checked against the published sources
            below and labelled with how many agree. Several of these are
            launch-week checklists that may well restate one another, so
            agreement between them is not the same as independent
            confirmation, and we do not present it as such. Anything we have
            since confirmed in game says so on the row.
          </p>
          <ul className="mt-2 space-y-1">
            {sources.map((source) => (
              <li key={source.id} className="text-muted">
                <a
                  href={source.url}
                  rel="nofollow noopener"
                  target="_blank"
                  className="hover:text-accent"
                >
                  {source.name}
                </a>
                <span className="text-muted/70">
                  {source.publishedAt
                    ? ` · dated ${formatDate(source.publishedAt)}`
                    : ""}
                  {" · checked "}
                  {formatDate(source.accessedAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="mt-8 text-sm">
        <Link href="/missions" className="font-medium hover:text-accent">
          Track individual story missions →
        </Link>
      </p>

      <SubmitEvidence
        entityId="requirements"
        entityName="the 100% requirements"
        path={PATH}
        contentVersion={manifest.contentVersion}
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={breadcrumbJsonLd([{ name: "100% requirements", path: PATH }])}
      />
      {total > 0 ? (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: TITLE,
            url: absoluteUrl(PATH),
            numberOfItems: total,
            itemListElement: groups
              .flatMap((group) => group.requirements)
              .filter((requirement) => requirement.status === "active")
              .map((requirement, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: requirement.name,
              })),
          }}
        />
      ) : null}

      {/* Drawn from what the page already says, in the wording people
          search. The component emits the matching FAQPage markup. */}
      <Faq
        entries={[
          {
            q: "How many requirements are there for 100% in GTA 6?",
            a: `${total}. They cover the story and optional tasks, the robbery and fencing totals, exploration and activities, and the discovery counts for vehicles, animals and weapons.`,
          },
          {
            q: "Do I have to do everything in the game?",
            a: "No, and this is the part people get wrong. Most requirements ask for part of a category rather than all of it, so there is spare almost everywhere. Each requirement page shows the gap between what exists and what you actually need.",
          },
          {
            q: "When does the 100% checklist appear in game?",
            a: "After you finish the story. Everything you do before that still counts toward it — you just cannot open the list until the end. That is why tracking it here is useful while you play.",
          },
          {
            q: "Why is there no percentage on this page?",
            a: "The game decides how much each requirement is worth and nobody has worked those values out. A percentage would be a guess, so we show plain counts instead.",
          },
          {
            q: "Is 100% the same as the platinum trophy?",
            a: "No. The in-game checklist, our own Atlas catalogue and the 55 trophies are three separate scores that do not add up to each other, which is why we keep them apart.",
          },
          {
            q: "Do I need an account to track my progress?",
            a: "No. Your ticks save in this browser, in whichever playthrough is open, and nothing is sent to us.",
          },
        ]}
      />
    </Container>
  );
}
