import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { StuckChecker } from "@/components/StuckChecker";
import {
  getManifest,
  getRequiredMissionIds,
  getRequirementGroups,
} from "@/lib/data";
import { requirementsPageIsIndexable } from "@/lib/indexable";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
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
      <h1 className="pt-6 text-page-title">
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
          The game keeps its 100% checklist hidden until you finish the story,
          so there is no list to compare against while you play. Guides also
          report that the figure on your save drops once the story ends. That
          is how you end up at 99% with nothing obvious left to do.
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
          href="/gta-6-100-por-ciento"
          className="font-medium hover:text-accent"
        >
          Track all 35 requirements as you go →
        </Link>
      </p>

      {/* Questions drawn from what this page already explains, in the
          wording people search. The component emits the matching FAQPage
          markup from the same array. */}
      <Faq path={PATH}
        entries={[
          {
            q: "Why am I stuck at 99% in GTA 6?",
            a: "Almost always one requirement is short by a small amount rather than anything being broken. The game hides its own 100% checklist until the story is finished, so while you are playing there is no list to compare against, and guides report that the figure on your save drops once the story ends. That is how you end up at 99 with nothing obvious left.",
          },
          {
            q: "Where do I see what is missing?",
            a: "In game, the checklist is under Progress, then Stats, then 100% Completion, and only after the story. Before that, work down the 35 requirements here and check each count against the menu it lives in.",
          },
          {
            q: "Does the game tell me which requirement is short?",
            a: "It shows each requirement with its count, so a line reading 97 of 100 is your answer. What it does not do is point you at the missing items, which is why the per-requirement pages here list where to read each count.",
          },
          {
            q: "Can I be locked out of 100%?",
            a: "Guides agree that the requirements themselves can still be finished in free roam after the story. A few other things in the game can be missed for good, so check the missables page if you are early on.",
          },
          {
            q: "Is 100% the same as the platinum trophy?",
            a: "No. The in-game 100% checklist, our own catalogue and the 55 trophies are three different scores, and they do not add up to each other. Finishing 100% earns one trophy; it does not earn the rest.",
          },
        ]}
        heading="Preguntas habituales cuando te atascas"
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "Stuck at 99%", path: PATH }])} />
    </Container>
  );
}
