import type { Metadata } from "next";
import Link from "next/link";

import { Faq } from "@/components/Faq";
import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { PlatinumRoadmap } from "@/components/PlatinumRoadmap";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { JsonLd } from "@/components/JsonLd";
import { TrackerControls } from "@/components/Tracker";
import { Trophies } from "@/components/Trophies";
import {
  getAllGroups,
  getManifest,
  getMissionGroups,
  getRequiredMissionIds,
  getRequirementGroups,
  getSources,
  getTrophies,
} from "@/lib/content";
import { trophiesPageIsIndexable } from "@/lib/indexable";
import { breadcrumbJsonLd, buildPageMetadata, formatDate } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site-config";
import { genuinelyMissable, roadmapRows } from "@/lib/trophy-roadmap";
import type { RoadmapContent } from "@/lib/trophy-roadmap";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 Trophies & Achievements — Full List & Platinum Roadmap";
const DESCRIPTION =
  "All 55 GTA 6 trophies with how each one unlocks, plus a platinum roadmap that reads your own tracker to say what is left. Hidden trophies stay covered until you choose to see them.";
const PATH = "/trophies";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: trophiesPageIsIndexable(getTrophies()).indexable,
});

export default function TrophiesPage() {
  const manifest = getManifest();
  const trophies = getTrophies();
  const sources = getSources();

  const content: RoadmapContent = {
    chapters: getMissionGroups(),
    requirementGroups: getRequirementGroups(),
    allGroups: getAllGroups(),
  };

  const active = trophies.filter((trophy) => trophy.status === "active");
  const hidden = active.filter((trophy) => trophy.hidden).length;
  const unknown = active.filter((trophy) => !trophy.requirement).length;

  const rows = roadmapRows(trophies, content);
  const losable = genuinelyMissable(active, content);

  /*
   * The same derivation, rendered on the server so there is something here for
   * a reader who arrives from a search and has ticked nothing. The roadmap
   * above is the live version; this is the part that is true for everybody.
   */
  const counters = rows.filter((row) => row.demand !== null);
  const freeWith100 = counters.filter(
    (row) => row.demand === "free-with-100" && !row.hidden,
  );
  const beyond100 = counters.filter((row) => row.demand === "beyond-100");
  const sameAs100 = counters.filter((row) => row.demand === "same-as-100");

  const linkedToStory = rows.filter(
    (row) => row.spec.kind === "mission" || row.spec.kind === "chapter",
  ).length;
  const unfollowed = rows.filter((row) => row.why !== null).length;

  const disputed = active.filter(
    (trophy) => trophy.missable?.permanent === null,
  );

  const faq = [
    {
      q: "How many trophies does GTA 6 have?",
      a:
        `${active.length}: one platinum, two gold, six silver and 46 bronze. ` +
        `${hidden} of them are hidden in game, which means the list does not ` +
        "show you what they are until you earn them. Three separate published " +
        "lists agree on every name and tier.",
    },
    {
      q: "Do I need 100% completion for the platinum trophy?",
      a:
        "Yes, but not only that. One gold trophy is awarded for reaching 100%, " +
        "and the platinum needs every other trophy including that one. Reaching " +
        `100% is not enough on its own: ${beyond100.length} trophies ask for ` +
        "things the official checklist does not require.",
    },
    {
      q: "Which GTA 6 trophies can be missed?",
      a:
        losable.length === 0
          ? "None, on the evidence we have. One trophy has a missable claim " +
            "against it and guides contradict each other about it, so we record " +
            "it as disputed rather than as a warning. One hidden trophy depends " +
            "on a mission that carries its own warning, but that mission is " +
            "reported recoverable, and a warning on something you need is not " +
            "the same as the trophy being losable."
          : `${losable.length}. Each one has a claim from more than one guide ` +
            "that it is gone for good once a deadline passes.",
    },
    {
      q: "How long does the GTA 6 platinum take?",
      a:
        "We do not publish a figure. No source we read states a completion " +
        "time for any individual trophy, and the estimates for the story alone " +
        "range from 30 minutes to an hour per mission across guides, which is " +
        "too wide to be useful. A made-up number is the one thing you would " +
        "plan your week around, so there is none here.",
    },
    {
      q: "What is the easiest way to track trophy progress?",
      a:
        "Tick trophies off on this page and they are saved in your browser. " +
        "The roadmap at the top then combines those ticks with your mission " +
        "progress and the counts you enter on the 100% checklist, and tells you " +
        "what is left for each trophy you have not earned.",
    },
  ];

  return (
    <Container width="content">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        GTA 6 trophies &amp; achievements
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        All {active.length} trophies, with how each one unlocks. Tracked on its
        own — earning trophies does not move your 100% completion figure, and
        the {hidden} hidden ones stay covered until you reveal them.
      </p>

      <TrackerControls />

      <PlatinumRoadmap
        rows={rows}
        requirementGroups={content.requirementGroups}
        requiredMissionIds={getRequiredMissionIds()}
      />

      <div className="mt-8">
        {/* Rows rather than the content bundle: the list needs each
            trophy's links and caveats, not 101 missions in the browser. */}
        <Trophies trophies={trophies} rows={rows} />
      </div>

      <section className="mt-10 text-sm">
        <h2 className="text-section font-bold tracking-tight">
          Which trophies come with 100%, and which do not
        </h2>
        <p className="mt-2 text-muted">
          We track the 35 official requirements and the {active.length} trophies
          separately, so we can compare what each one asks for.{" "}
          {counters.length} trophies are counted through a requirement the
          checklist already measures. That comparison is arithmetic on two
          published numbers, not a claim about the game — both are shown side by
          side on every row above so you can check it.
        </p>

        <h3 className="mt-4 font-semibold text-ink">
          {freeWith100.length + sameAs100.length} you pass on the way
        </h3>
        <p className="mt-1 text-muted">
          These ask for the same as the checklist or less, so going for 100%
          earns them without a detour. {freeWith100[0]?.name} needs{" "}
          {freeWith100[0]?.ask} where the checklist asks{" "}
          {freeWith100[0]?.hundredAsk}, for instance.
        </p>
        <ul className="mt-2 space-y-1 text-muted">
          {[...freeWith100, ...sameAs100.filter((row) => !row.hidden)].map(
            (row) => (
              <li key={row.trophyId}>
                <span className="font-medium text-ink">{row.name}</span> —{" "}
                {row.requirement} Trophy asks {row.ask}; 100% asks{" "}
                {row.hundredAsk}.
              </li>
            ),
          )}
        </ul>

        <h3 className="mt-4 font-semibold text-ink">
          {beyond100.length} that need more than 100%
        </h3>
        <p className="mt-1 text-muted">
          Reaching 100% will not earn these. They are the reason a platinum run
          is longer than a completion run.
        </p>
        <ul className="mt-2 space-y-1 text-muted">
          {beyond100.map((row) => (
            <li key={row.trophyId}>
              <span className="font-medium text-ink">{row.name}</span> —{" "}
              {row.requirement}{" "}
              {row.hundredAsk
                ? `Trophy asks ${row.ask}; 100% only asks ${row.hundredAsk}.`
                : "Not on the official checklist at all."}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Trophies tied to the story, and what unlocks them
        </h2>
        <p className="mt-2 text-muted">
          {linkedToStory} trophies are earned by finishing a specific mission or
          a whole chapter. We match those from the trophy&rsquo;s own wording to
          the mission of that name, so every one links straight to that
          mission&rsquo;s walkthrough and its prerequisites. Because they are
          story beats, nearly all are hidden trophies, and the link only appears
          once you reveal the row.
        </p>
        <p className="mt-2 text-muted">
          Five hidden trophies ask you to finish a named character&rsquo;s last
          mission. We do not link those. Our mission list says plainly that the
          order can vary between playthroughs, so &ldquo;the last one&rdquo; is
          not something we can read off it, and sending you to the wrong mission
          would cost you the trophy you came to check.
        </p>
        <Link
          href="/missions"
          className="mt-1.5 inline-block font-medium hover:text-accent"
        >
          All missions, chapter by chapter →
        </Link>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          No difficulty ratings, no time estimates
        </h2>
        <p className="mt-2 text-muted">
          Other trophy guides rate each trophy for difficulty and give you a
          completion time. We publish neither, because no source we hold states
          either figure for any individual GTA 6 trophy. Nobody has finished the
          game and written it up yet.
        </p>
        <p className="mt-2 text-muted">
          Those are the two numbers a player plans around, which is exactly why
          we will not estimate them. What you get instead is sourced: what each
          trophy asks for, whether the 100% checklist already covers it, and how
          far along your own tracker says you are. When somebody publishes real
          difficulty and timing data, it will appear here with the source named.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Why some trophies say nothing
        </h2>
        <p className="mt-2 text-muted">
          {unknown} of the {active.length} show only flavour text in game, and
          no source we read states what actually triggers them. Rather than
          guess, those rows say so. They will be filled in as the conditions are
          confirmed. In total, {unfollowed} trophies have nothing this site can
          count toward — those and the one-off feats, like robbing a jewellery
          store unseen, which you either did or did not do.
        </p>
        <p className="mt-2 text-muted">
          The tier and name of every trophy here is agreed by three independent
          lists. Individual unlock conditions are not always: where the sources
          disagree, the row carries a &ldquo;sources disagree&rdquo; tag with
          the detail.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Can a trophy be missed?</h2>
        <p className="mt-2 text-muted">
          {losable.length === 0
            ? `None of the ${active.length} are reported as genuinely missable.`
            : `${losable.length} are reported as genuinely missable.`}{" "}
          {disputed.length > 0
            ? `${disputed.length === 1 ? "One is" : `${disputed.length} are`} disputed: two guides
               directly contradict each other about whether a Chapter 1
               meditation is required for Positive Mental Attitude, and neither
               has shown it from gameplay. Doing that meditation is safe under
               both readings, so that is the advice.`
            : ""}
        </p>
        <p className="mt-2 text-muted">
          One thing we are careful about: a trophy is not missable just because
          something it depends on carries a warning. Child&rsquo;s Play has one
          — it fails outright if the wrong person dies, and missions cannot be
          replayed — and a hidden trophy depends on finishing it. But both
          guides that raise it also say Retry Checkpoint puts you back at the
          objective, so the mission is recoverable and the trophy is not at
          risk. A counter can never make a trophy missable either: missing one
          chance to add to a count is not the same as the count becoming
          unreachable.
        </p>
        <Link
          href="/missables"
          className="mt-1.5 inline-block font-medium hover:text-accent"
        >
          The full missables list →
        </Link>
      </section>

      <Faq entries={faq} heading="GTA 6 trophy questions" />

      {sources.length > 0 ? (
        <section className="mt-8 text-sm">
          <h2 className="text-base font-semibold">Sources</h2>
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
        <Link
          href="/gta-6-100-percent-completion"
          className="font-medium hover:text-accent"
        >
          Track the 35 official 100% requirements →
        </Link>
      </p>

      <SubmitEvidence
        entityId="trophies"
        entityName="the trophy list"
        path={PATH}
        contentVersion={manifest.contentVersion}
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={breadcrumbJsonLd([{ name: "Trophies", path: PATH }])} />
      {active.length > 0 ? (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: TITLE,
            url: absoluteUrl(PATH),
            numberOfItems: active.length,
            // Hidden trophies are story spoilers, so they stay out of search
            // results for the same reason they stay covered on the page.
            itemListElement: active
              .filter((trophy) => !trophy.hidden)
              .map((trophy, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: trophy.name,
              })),
          }}
        />
      ) : null}
    </Container>
  );
}
