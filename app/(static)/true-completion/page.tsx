import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import {
  getAllGroups,
  getManifest,
  getRequirementGroups,
  getTrophies,
} from "@/lib/data";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { Container } from "@/components/Container";
import { RequirementMarginChart } from "@/components/RequirementMarginChart";

const TITLE = "GTA 6 Official 100% vs True Completion";
const DESCRIPTION =
  "Official 100% completion in GTA 6 is not the same as finishing everything, and the weighting behind it has never been proven. Here is what each number means.";
const PATH = "/true-completion";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // Original explanatory writing. It does not depend on item counts.
  indexable: true,
});

export default function TrueCompletionPage() {
  const manifest = getManifest();

  const requirements = getRequirementGroups()
    .flatMap((group) => group.requirements)
    .filter((entry) => entry.status === "active");

  const trophies = getTrophies().filter((entry) => entry.status === "active");

  const groups = getAllGroups();
  const trackable = groups
    .flatMap((group) => group.items)
    .filter((item) => item.status === "active").length;

  return (
    <Container>
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        Two different numbers
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Completionists argue that official 100% in GTA 6 is not really
        finishing the game. They have a point, and the two numbers measure
        genuinely different things.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-base font-semibold">Official 100%</h2>
          <p className="mt-1 text-3xl font-bold tabular-nums">
            {requirements.length}
            <span className="ml-1 text-sm font-normal text-muted">
              requirements
            </span>
          </p>
          <p className="mt-2 text-sm text-muted">
            The game&rsquo;s own checklist. Meeting all of it is what the game
            calls 100%, and it earns the gold trophy. It does not require
            finding everything.
          </p>
          <Link
            href="/gta-6-100-percent-completion"
            className="mt-2 inline-block text-sm font-medium hover:text-accent"
          >
            Track it →
          </Link>
        </section>

        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-base font-semibold">Everything else</h2>
          <p className="mt-1 text-3xl font-bold tabular-nums">
            {trackable}
            <span className="ml-1 text-sm font-normal text-muted">
              entries so far
            </span>
          </p>
          <p className="mt-2 text-sm text-muted">
            Our catalogue of what is in the game, including plenty that
            official 100% never asks for. This is an inventory still being
            built, not a finished total — so there is no percentage, because
            we do not know the denominator.
          </p>
          <Link
            href="/catalogue"
            className="mt-2 inline-block text-sm font-medium hover:text-accent"
          >
            Browse it →
          </Link>
        </section>
      </div>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Why official 100% leaves things out
        </h2>
        <p className="mt-2 text-muted">
          Most of the requirements ask for a share rather than the lot. You
          need 200 of the 277 base vehicles scanned, 100 of 255 animals
          studied, 15 of 18 card sets, 300 of 397 stunt jumps. Added up, a
          player can hit official 100% while leaving hundreds of individual
          things undone — and skipping the most awkward ones is a deliberate
          strategy, not a mistake.
        </p>
        <p className="mt-2 text-muted">
          That is why every requirement page here shows the gap. Knowing you
          can skip 77 vehicles is more useful than knowing there are 277.
        </p>

        {/*
         * The paragraph above is the most surprising true thing on the site and
         * it reads as an aside, because its evidence is eighteen separate
         * "200 of 277" figures spread across eighteen pages. Summed on one
         * axis it becomes the point of the page.
         *
         * Figures come from the requirements themselves, so the chart cannot
         * disagree with the pages it is summarising.
         */}
        <RequirementMarginChart
          requirements={requirements
            .filter(
              (entry): entry is typeof entry & { required: number; totalAvailable: number } =>
                typeof entry.required === "number" &&
                typeof entry.totalAvailable === "number",
            )
            .map((entry) => ({
              id: entry.id,
              name: entry.name,
              required: entry.required,
              totalAvailable: entry.totalAvailable,
            }))}
          noMarginCount={
            requirements.filter(
              (entry) =>
                typeof entry.required === "number" &&
                typeof entry.totalAvailable === "number" &&
                entry.required === entry.totalAvailable,
            ).length
          }
        />
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          And why there is no single percentage
        </h2>
        <p className="mt-2 text-muted">
          The game weights its requirements internally. Finishing the story is
          worth far more than finding one collectible, so a plain &ldquo;20 of
          35 met&rdquo; does not translate into &ldquo;57% complete&rdquo;.
        </p>
        <p className="mt-2 text-muted">
          Those weights have never been established. Two of the larger
          competitors publish different models, and we checked both on 21
          November 2026:
        </p>
        <ul className="mt-2 space-y-1.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-muted">
          <li>
            <strong className="text-ink">A four-category split</strong> —
            Story 50%, Tasks 27%, Exploration &amp; Activities 20%, Discovery
            3% — is published by one site, with sub-weights, and it states its
            own checklist uses those numbers. No gameplay evidence is shown
            for them.
          </li>
          <li>
            <strong className="text-ink">A three-group model</strong> is
            implied by another, which describes &ldquo;three weighted
            groups&rdquo; but publishes no percentages at all. A 45/45/10
            breakdown has been attributed to it; we could not find those
            figures on the live site.
          </li>
        </ul>
        <p className="mt-2 text-muted">
          So the two are probably not even disagreeing about the same thing:
          one divides completion four ways, the other three. Until somebody
          reads the real weights off the in-game completion screen, any blended
          percentage is a guess dressed up as a measurement.
        </p>
        <p className="mt-2 text-muted">
          We publish the disagreement instead, and leave our own weighting
          empty. If you find a screenshot of that screen, it would settle the
          question — the report form on any requirement page takes it.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">A third number: trophies</h2>
        <p className="mt-2 text-muted">
          There are {trophies.length} trophies, and they are a separate system
          again. One of them is awarded for official 100%, but the rest ask for
          things the checklist never mentions. A trophy never counts toward
          either number above.
        </p>
        <Link
          href="/trophies"
          className="mt-1 inline-block font-medium hover:text-accent"
        >
          The full trophy list →
        </Link>
      </section>

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={breadcrumbJsonLd([{ name: "Two different numbers", path: PATH }])}
      />
    </Container>
  );
}
