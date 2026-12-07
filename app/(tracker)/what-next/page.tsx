import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { Planner } from "@/components/Planner";
import { TrackerControls } from "@/components/Tracker";
import {
  getActivityGroups,
  getCollectibleGroups,
  getManifest,
  getMissables,
  getMissionGroups,
  getRequiredMissionIds,
  getRequirementGroups,
} from "@/lib/data";
import { requirementsPageIsIndexable } from "@/lib/indexable";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const TITLE = "What to Do Next in GTA 6";
const DESCRIPTION =
  "Tell it your chapter and what you are chasing, and it lists what to do next from your own tracked progress — missable content first.";
const PATH = "/what-next";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // The advice is built from the requirement records, so it is only worth
  // indexing while those are well evidenced.
  indexable: requirementsPageIsIndexable(getRequirementGroups()).indexable,
});

export default function WhatNextPage() {
  const manifest = getManifest();

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        What should I do next?
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Most trackers hand you a list and leave you to it. This one reads what
        you have already ticked off and tells you what is worth doing now —
        starting with anything you could lose, because missions cannot be
        replayed.
      </p>

      <TrackerControls />

      <Planner
        requirementGroups={getRequirementGroups()}
        missionChapters={getMissionGroups()}
        otherGroups={[...getCollectibleGroups(), ...getActivityGroups()]}
        missables={getMissables()}
        requiredMissionIds={getRequiredMissionIds()}
      />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">How it decides</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
          <li>
            <strong className="text-ink">Anything you could lose</strong>, and
            within that, the settled warnings before the disputed ones.
          </li>
          <li>
            <strong className="text-ink">Story progress</strong> — the next
            unticked mission in the chapter you selected.
          </li>
          <li>
            <strong className="text-ink">Official 100%</strong> — unmet
            requirements, smallest remaining gap first, because finishing
            something that needs two more beats starting something that needs
            two hundred.
          </li>
          <li>
            <strong className="text-ink">Already started</strong> — categories
            you are part-way through.
          </li>
        </ol>
        <p className="mt-2 text-muted">
          Every suggestion says why it is there. Three of the tiers in our own
          plan need data nobody has published yet — proximity, routes and
          unlock dependencies — and the page lists those rather than pretending
          the advice already accounts for them.
        </p>
      </section>

      <p className="mt-6 text-sm">
        <Link href="/missables" className="font-medium hover:text-accent">
          What you can miss →
        </Link>
      </p>

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "What next", path: PATH }])} />
    </Container>
  );
}
