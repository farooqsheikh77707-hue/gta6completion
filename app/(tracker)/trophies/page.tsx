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
  getTrophyEstimates,
  getTrophyXbox,
} from "@/lib/content";
import { trophiesPageIsIndexable } from "@/lib/indexable";
import { breadcrumbJsonLd, buildPageMetadata, formatDate } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site-config";
import { TIER_LABEL, TIER_ORDER } from "@/lib/trophies";
import {
  genuinelyMissable,
  roadmapRows,
  trophySourceIds,
} from "@/lib/trophy-roadmap";
import type { RoadmapContent } from "@/lib/trophy-roadmap";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 Trophies & Achievements — All 55, Platinum Roadmap";
const DESCRIPTION =
  "All 55 GTA 6 trophies and Xbox achievements with how each one unlocks, plus a platinum roadmap that reads your own tracker to say what is left. No invented difficulty ratings or completion times.";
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
  const estimates = getTrophyEstimates();
  const xbox = getTrophyXbox();

  // Only what the trophy content cites. See trophySourceIds for why.
  const cited = trophySourceIds(trophies, estimates, xbox);
  const sources = getSources().filter((source) => cited.has(source.id));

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
  const disputed = active.filter(
    (trophy) => trophy.missable?.permanent === null,
  );

  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const timeClaims = estimates.filter((e) => e.kind === "platinum-time");
  const difficultyClaims = estimates.filter(
    (e) => e.kind === "platinum-difficulty",
  );

  /*
   * The same derivation the roadmap uses, rendered on the server so there is
   * something here for a reader who arrives from a search and has ticked
   * nothing. The roadmap above is the live version; this is the part that is
   * true for everybody.
   */
  const counters = rows.filter((row) => row.demand !== null);
  const freeWith100 = counters.filter(
    (row) => row.demand === "free-with-100" && !row.hidden,
  );
  const beyond100 = counters.filter((row) => row.demand === "beyond-100");
  const sameAs100 = counters.filter(
    (row) => row.demand === "same-as-100" && !row.hidden,
  );
  const linkedToStory = rows.filter(
    (row) => row.spec.kind === "mission" || row.spec.kind === "chapter",
  ).length;
  const unfollowed = rows.filter((row) => row.why !== null).length;

  const tierCounts = TIER_ORDER.map((tier) => ({
    tier,
    count: active.filter((trophy) => trophy.tier === tier).length,
  })).filter((entry) => entry.count > 0);

  const faq = [
    {
      q: "How many trophies does GTA 6 have?",
      a:
        `${active.length}: one platinum, two gold, six silver and 46 bronze. ` +
        `${hidden} of them are hidden in game, so the list does not show what ` +
        "they are until you earn them. Three separate published lists agree on " +
        "every name and tier.",
    },
    {
      q: "What is the GTA 6 platinum trophy called?",
      a:
        "Vice Got a Price! It is awarded for earning every other trophy, so it " +
        "is not something you go for directly — it ticks itself once the other " +
        `${active.length - 1} are done.`,
    },
    {
      q: "Do I need 100% completion for the platinum trophy?",
      a:
        "Yes, but 100% on its own is not enough. One gold trophy, A Long Road, " +
        "is awarded for reaching 100%, and the platinum needs every trophy " +
        `including that one. ${beyond100.length} trophies ask for more than the ` +
        "official checklist does, so you will still have work left when the " +
        "checklist reads 100%.",
    },
    {
      q: "How long does the GTA 6 platinum take?",
      a:
        timeClaims.length > 0
          ? `We do not publish a figure of our own, because we have not finished ` +
            `the game. Two guides say about 200 hours. Neither shows how it was ` +
            `worked out, the two numbers match each other exactly so they may ` +
            `not be independent, and one of the two sells GTA 6 completion ` +
            `services, which a big number helps sell. Treat 200 as a rumour ` +
            `with a round number attached.`
          : "No source we hold states a figure, so we do not publish one.",
    },
    {
      q: "How hard is the GTA 6 platinum?",
      a:
        "Nobody has published a rating we would repeat. One guide scores it 4 " +
        "out of 10 without saying what the scale means. Another says there are " +
        "no skill walls at all and the whole list is time rather than " +
        "difficulty. There are no difficulty-setting trophies, and every " +
        "trophy is earned offline.",
    },
    {
      q: "Which GTA 6 trophies can be missed?",
      a:
        losable.length === 0
          ? "None, on the evidence we have. One trophy, Positive Mental " +
            "Attitude, has a missable claim against it, and two guides directly " +
            "contradict each other about whether it holds — so we record it as " +
            "disputed rather than print a warning. Doing the Chapter 1 " +
            "meditation is safe either way, so do that and you have covered it."
          : `${losable.length}. Each has a claim from more than one guide that ` +
            "it is gone for good once a deadline passes.",
    },
    {
      q: "Are there any online or DLC trophies in GTA 6?",
      a: xbox
        ? "No. All 55 are earned in single-player. Nothing needs GTA Online, " +
          "no downloadable content is involved, and there is no difficulty " +
          "setting to pick."
        : "We have no source for this yet.",
    },
    {
      q: "How many achievements does GTA 6 have on Xbox?",
      a: xbox
        ? `${xbox.achievements}, worth ${xbox.gamerscore.toLocaleString("en-GB")} Gamerscore in total. ` +
          "There is no platinum on Xbox — the equivalent is a Mythic " +
          "achievement worth 0 Gamerscore, so the most you can add to your " +
          "score is 1,000 either way."
        : "We have no source for the Xbox list yet.",
    },
    {
      q: "Can you replay missions in GTA 6?",
      a:
        "No, and that is why trophy order matters more here than in earlier " +
        "GTA games. A mission you fail or skip is gone for that save, so the " +
        "missable warnings on this site are about missions far more often than " +
        "about trophies.",
    },
    {
      q: "What is the easiest way to track GTA 6 trophy progress?",
      a:
        "Tick trophies off on this page and they are saved in your browser. " +
        "The roadmap at the top then combines those ticks with your mission " +
        "progress and the counts you enter on the 100% checklist, and tells " +
        "you what is left for every trophy you have not earned.",
    },
  ];

  return (
    <Container width="content">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        GTA 6 trophies &amp; achievements
      </h1>
      <p className="mt-2 text-sm text-muted">
        All {active.length} trophies, with how each one unlocks. Tracked on its
        own — earning trophies does not move your 100% completion figure, and
        the {hidden} hidden ones stay covered until you reveal them.
      </p>

      {/* The block a trophy-guide reader looks for first. Ours differs from
          the convention in one way that matters: difficulty and time say who
          claimed them rather than printing a number as though we measured it. */}
      <dl className="mt-5 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2">
        <Fact label="Trophies">
          {active.length} ·{" "}
          {tierCounts
            .map((entry) => `${entry.count} ${TIER_LABEL[entry.tier]}`)
            .join(", ")}
        </Fact>
        <Fact label="Hidden in game">
          {hidden}, covered here until you reveal them
        </Fact>
        <Fact label="Online or DLC trophies">
          {xbox?.allOffline ? "None — all 55 are single-player" : "Unknown"}
        </Fact>
        <Fact label="Xbox">
          {xbox
            ? `${xbox.achievements} achievements, ${xbox.gamerscore.toLocaleString("en-GB")} Gamerscore, no platinum`
            : "Not yet sourced"}
        </Fact>
        <Fact label="Genuinely missable">
          {losable.length === 0 ? "None" : losable.length}
          {disputed.length > 0
            ? ` · ${disputed.length} disputed, not warned about`
            : ""}
        </Fact>
        <Fact label="Difficulty rating">
          None of ours.{" "}
          {difficultyClaims.length > 0
            ? `${difficultyClaims.length} guides disagree — see below`
            : "No source states one"}
        </Fact>
        <Fact label="Time to platinum">
          None of ours.{" "}
          {timeClaims.length > 0
            ? "Two guides say about 200 hours, neither shows its working"
            : "No source states one"}
        </Fact>
        {/* Derived as the complement of `unfollowed` so this can never
            disagree with the roadmap's own "nothing here can follow" count. */}
        <Fact label="What this page tracks for you">
          {active.length - unfollowed} of the {active.length} are joined to your
          own progress
        </Fact>
      </dl>

      <div className="mt-6">
        <TrackerControls />
      </div>

      <PlatinumRoadmap
        rows={rows}
        requirementGroups={content.requirementGroups}
        requiredMissionIds={getRequiredMissionIds()}
      />

      <h2 className="mt-10 text-section font-bold tracking-tight">
        All {active.length} GTA 6 trophies and how to unlock them
      </h2>
      <p className="mt-2 mb-4 text-sm text-muted">
        Tick one off and it saves in this browser. Reveal a hidden trophy only
        if you do not mind knowing — nearly all of them are story moments.
      </p>
      {/* Rows rather than the content bundle: the list needs each trophy's
          links and caveats, not 101 missions in the browser. */}
      <Trophies trophies={trophies} rows={rows} />

      <section className="mt-10 text-sm">
        <h2 className="text-section font-bold tracking-tight">
          Which trophies come with 100% completion, and which do not
        </h2>
        <p className="mt-2 text-muted">
          We track the 35 official requirements and the {active.length} trophies
          as separate systems, so we can compare what each one asks for.{" "}
          {counters.length} trophies are counted through a requirement the
          checklist already measures. That comparison is arithmetic on two
          published numbers rather than a claim about the game, and both numbers
          sit side by side on every row above so you can check it.
        </p>

        <h3 className="mt-4 font-semibold text-ink">
          {freeWith100.length + sameAs100.length} you earn on the way to 100%
        </h3>
        <p className="mt-1 text-muted">
          These ask for the same as the checklist or less, so going for 100%
          picks them up without a detour.
        </p>
        <ul className="mt-2 space-y-1 text-muted">
          {[...freeWith100, ...sameAs100].map((row) => (
            <li key={row.trophyId}>
              <span className="font-medium text-ink">{row.name}</span> —{" "}
              {row.requirement} Trophy asks {row.ask}; 100% asks{" "}
              {row.hundredAsk}.
            </li>
          ))}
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
        <h2 className="text-section font-bold tracking-tight">
          How long does the GTA 6 platinum take?
        </h2>
        <p className="mt-2 text-muted">
          We do not publish a figure, because nobody here has finished the game
          and a completion time is the number you would plan a week around. Two
          guides do publish one. Here is what each says and why we are not
          repeating it as fact.
        </p>
        <ClaimList claims={timeClaims} sourceById={sourceById} />
        <p className="mt-3 text-muted">
          Both land on the same round 200, neither shows a playtime log or a
          method, and because the figures match exactly they may not be two
          independent estimates at all. What we can tell you instead is
          sourced: the{" "}
          <Link
            href="/gta-6-100-percent-completion"
            className="text-accent hover:underline"
          >
            35 requirements
          </Link>{" "}
          and their exact targets, which of them you have met, and which
          trophies are still outstanding.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-section font-bold tracking-tight">
          How hard is the GTA 6 platinum?
        </h2>
        <p className="mt-2 text-muted">
          There is no rating here either, and the two guides that address it do
          not agree on the kind of answer, let alone the answer.
        </p>
        <ClaimList claims={difficultyClaims} sourceById={sourceById} />
        <p className="mt-3 text-muted">
          One thing is agreed and worth knowing: no trophy depends on a
          difficulty setting, and none needs online play. Whatever the platinum
          costs you, it is measured in hours rather than skill.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-section font-bold tracking-tight">
          Which GTA 6 trophies can be missed?
        </h2>
        <p className="mt-2 text-muted">
          {losable.length === 0
            ? `None of the ${active.length} are reported as genuinely missable.`
            : `${losable.length} are reported as genuinely missable.`}{" "}
          {disputed.length > 0
            ? `${disputed.length === 1 ? "One is" : `${disputed.length} are`} disputed. Two guides directly contradict each other about whether a Chapter 1 meditation is needed for Positive Mental Attitude, and neither has shown it from gameplay. Doing that meditation is safe under both readings and costs nothing, so that is the advice.`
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

      <section className="mt-8 text-sm">
        <h2 className="text-section font-bold tracking-tight">
          Which trophies are tied to the story?
        </h2>
        <p className="mt-2 text-muted">
          {linkedToStory} are earned by finishing a specific mission or a whole
          chapter, and each one links straight to that mission&rsquo;s
          walkthrough. We match them from the trophy&rsquo;s own wording to the
          mission of that name, so the link cannot drift from the text. Because
          they are story beats, nearly all are hidden trophies, and the link
          only appears once you reveal the row.
        </p>
        <p className="mt-2 text-muted">
          Five hidden trophies ask you to finish a named character&rsquo;s last
          mission. We do not link those, and no guide we read resolves them
          either. Our mission list says plainly that the order can vary between
          playthroughs, so &ldquo;the last one&rdquo; is not something we can
          read off it, and sending you to the wrong mission would cost you the
          trophy you came to check.
        </p>
        <Link
          href="/missions"
          className="mt-1.5 inline-block font-medium hover:text-accent"
        >
          All missions, chapter by chapter →
        </Link>
      </section>

      {xbox ? (
        <section className="mt-8 text-sm">
          <h2 className="text-section font-bold tracking-tight">
            GTA 6 achievements on Xbox
          </h2>
          <p className="mt-2 text-muted">
            Xbox Series X and S get the same {xbox.achievements} as
            achievements, worth {xbox.gamerscore.toLocaleString("en-GB")}{" "}
            Gamerscore in total. {xbox.platinumEquivalent} Every name and
            unlock condition on this page applies to both platforms, so the
            roadmap and the tracker work the same either way.
          </p>
          <p className="mt-2 text-muted">
            We do not list the Gamerscore value of each achievement. We have not
            read those off a console ourselves, and copying 55 numbers out of
            another site&rsquo;s table would be taking their work rather than
            sourcing data.{" "}
            {xbox.sources
              .map((id) => sourceById.get(id)?.name ?? id)
              .join(" and ")}{" "}
            both publish the per-achievement values if you need them.
          </p>
        </section>
      ) : null}

      <section className="mt-8 text-sm">
        <h2 className="text-section font-bold tracking-tight">
          Why some trophies say nothing
        </h2>
        <p className="mt-2 text-muted">
          {unknown} of the {active.length} show only flavour text in game, and
          no source we read states what actually triggers them. Rather than
          guess, those rows say so. They will be filled in as the conditions are
          confirmed. In total {unfollowed} trophies have nothing this site can
          count toward — those, and the one-off feats like robbing a jewellery
          store unseen, which you either did or did not do.
        </p>
        <p className="mt-2 text-muted">
          The tier and name of every trophy here is agreed by three independent
          lists. Individual unlock conditions are not always: where the sources
          disagree, the row carries a &ldquo;sources disagree&rdquo; tag with
          the detail.
        </p>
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

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-surface p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}

/**
 * Somebody else's number, with their name on it.
 *
 * Every claim renders its basis and its weakness together. Printing the figure
 * without both is how a borrowed guess turns into a fact over a few redesigns.
 */
function ClaimList({
  claims,
  sourceById,
}: {
  claims: readonly {
    label: string;
    sourceId: string;
    basis: string;
    weakness: string;
  }[];
  sourceById: Map<string, { name: string; url: string }>;
}) {
  if (claims.length === 0) return null;

  return (
    <ul className="mt-3 space-y-2">
      {claims.map((claim) => {
        const source = sourceById.get(claim.sourceId);
        return (
          <li
            key={`${claim.sourceId}-${claim.label}`}
            className="rounded-card border border-line bg-surface p-3"
          >
            <p className="font-semibold text-ink">
              {claim.label}
              <span className="font-normal text-muted">
                {" — "}
                {source ? (
                  <a
                    href={source.url}
                    rel="nofollow noopener"
                    target="_blank"
                    className="hover:text-accent"
                  >
                    {source.name}
                  </a>
                ) : (
                  claim.sourceId
                )}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted">{claim.basis}</p>
            <p className="mt-1 text-xs text-muted">
              <span className="font-semibold text-ink">Why we hesitate: </span>
              {claim.weakness}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
