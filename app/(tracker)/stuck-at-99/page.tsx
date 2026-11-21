import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { StuckChecker } from "@/components/StuckChecker";
import {
  getManifest,
  getRequiredMissionIds,
  getRequirementGroups,
} from "@/lib/data";
import { requirementsPageIsIndexable } from "@/lib/indexable";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { Container } from "@/components/Container";

const TITLE = "Stuck at 99% in GTA 6? Find What You're Missing";
const DESCRIPTION =
  "Enter your counts from the in-game menus and see exactly which 100% completion requirements you have not met yet, and by how much.";
const PATH = "/stuck-at-99";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // Indexable on the same basis as the requirements it checks against: the
  // tool is only useful if those are well evidenced.
  indexable: requirementsPageIsIndexable(getRequirementGroups()).indexable,
});

export default function StuckAt99Page() {
  const manifest = getManifest();
  const groups = getRequirementGroups();

  return (
    <Container>
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        Stuck at 99%?
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Earlier GTA games had save-file checkers that told you what was
        missing. GTA 6 is console-only, so there is nothing to upload — but you
        can read your counts off the in-game menus, and this will tell you
        which requirements are short and by how much.
      </p>

      <StuckChecker
        groups={groups}
        requiredMissionIds={getRequiredMissionIds()}
      />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Why the game is not telling you
        </h2>
        <p className="mt-2 text-muted">
          The 100% checklist is reported to stay hidden until after the
          credits, so during the story there is no in-game list to compare
          against. Several outlets also report that the completion figure a
          save displays drops once the story is finished, which is why a
          player can be at 99% with nothing obvious left to do.
        </p>
        <p className="mt-2 text-muted">
          Both of those are reported rather than confirmed by us — we have not
          seen the screen ourselves. They are the reason this page exists, so
          they are stated as what they are.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          If everything here is met and you are still short
        </h2>
        <p className="mt-2 text-muted">
          Then the gap is in something not on our list. The requirements here
          are compiled from published checklists that agree with each other,
          and agreement between them is not proof — one of them could be
          wrong, or the list could be incomplete.
        </p>
        <p className="mt-2 text-muted">
          If you find the missing piece, the report form on any requirement
          page sends it to us.
        </p>
      </section>

      <p className="mt-8 text-sm">
        <Link
          href="/gta-6-100-percent-completion"
          className="font-medium hover:text-accent"
        >
          Track all 35 requirements as you go →
        </Link>
      </p>

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={breadcrumbJsonLd([{ name: "Stuck at 99%", path: PATH }])} />
    </Container>
  );
}
