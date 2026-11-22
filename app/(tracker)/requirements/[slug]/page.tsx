import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { VerificationBadge, CrossCheckedBadge } from "@/components/Badge";
import { Container } from "@/components/Container";
import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { RequirementTracker } from "@/components/RequirementTracker";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import {
  getManifest,
  getRequiredMissionIds,
  getRequirementGroups,
  getSources,
} from "@/lib/data";
import { requirementPageIsIndexable } from "@/lib/indexable";
import {
  findRequirement,
  requirementSlug,
  requirementSpare,
} from "@/lib/requirements";
import type { Requirement } from "@/lib/requirements";
import { breadcrumbJsonLd, buildPageMetadata, faqJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site-config";
import {
  independenceSummary,
  isCrossChecked,
  needsVerificationBadge,
} from "@/lib/types";
import type { VerificationStatus } from "@/lib/types";

type RouteParams = { slug: string };

export function generateStaticParams(): RouteParams[] {
  return getRequirementGroups()
    .flatMap((group) => group.requirements)
    .filter((requirement) => requirement.status === "active")
    .map((requirement) => ({ slug: requirementSlug(requirement.id) }));
}

export const dynamicParams = false;

function amount(requirement: Requirement, value: number): string {
  return requirement.type === "currency"
    ? `$${value.toLocaleString("en-US")}`
    : String(value);
}

/**
 * Google shows roughly 65 characters, and several requirement names are long
 * enough to blow that on their own. The suffix is dropped rather than letting
 * the name be the thing that gets cut.
 */
function titleFor(requirement: Requirement): string {
  const full = `GTA 6 ${requirement.name} — How Many You Need`;
  return full.length <= 65 ? full : `GTA 6 ${requirement.name}`;
}

/**
 * Written per requirement rather than from one template, because the useful
 * fact differs: sometimes it is the spare count, sometimes that there are no
 * spares, sometimes that nobody knows the total.
 */
function descriptionFor(requirement: Requirement): string {
  const need = amount(requirement, requirement.required);
  const spare = requirementSpare(requirement);

  if (requirement.type === "boolean") {
    return (
      `What "${requirement.name}" means for GTA 6 100% completion, how it is ` +
      `satisfied, and how well evidenced it is. Track it with no account.`
    );
  }

  if (requirement.totalAvailable === null) {
    return (
      `GTA 6 needs ${need} for ${requirement.name}. No source we read states ` +
      `a total, so the ceiling is unknown. Track your count and see the gap.`
    );
  }

  const total = amount(requirement, requirement.totalAvailable);

  if (spare !== null && spare > 0) {
    return (
      `GTA 6 needs ${need} of the ${total} for ${requirement.name}, so ` +
      `${amount(requirement, spare)} are spare and you can skip the awkward ` +
      `ones. Track your count and see the gap.`
    );
  }

  return (
    `GTA 6 needs all ${total} for ${requirement.name} — there are no spares ` +
    `on this one. Track your count and see what is left.`
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { slug } = await params;
  const found = findRequirement(getRequirementGroups(), slug);

  if (!found) return { title: "Not found", robots: { index: false } };

  const { requirement } = found;

  const metadata = buildPageMetadata({
    title: titleFor(requirement),
    description: descriptionFor(requirement),
    path: `/requirements/${slug}`,
    indexable: requirementPageIsIndexable(requirement),
  });

  // A card showing what this requirement needs, rather than the generic site
  // image. No count is passed: the page is public, so the card must not imply
  // anyone's progress.
  const card = absoluteUrl(`/api/og?r=${encodeURIComponent(slug)}`);

  return {
    ...metadata,
    openGraph: { ...metadata.openGraph, images: [{ url: card }] },
    twitter: { card: "summary_large_image", images: [card] },
  };
}

export default async function RequirementPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { slug } = await params;
  const found = findRequirement(getRequirementGroups(), slug);

  if (!found || found.requirement.status !== "active") notFound();

  const { requirement, group } = found;
  const manifest = getManifest();
  const spare = requirementSpare(requirement);
  const requiredMissionIds = getRequiredMissionIds();
  const activeRequirementCount = getRequirementGroups()
    .flatMap((entry) => entry.requirements)
    .filter((entry) => entry.status === "active").length;

  const sources = getSources().filter((source) =>
    (requirement.evidence?.sources ?? []).includes(source.id),
  );

  const siblings = group.requirements
    .filter(
      (entry) => entry.status === "active" && entry.id !== requirement.id,
    )
    .slice(0, 6);

  /*
   * The questions people actually type, in their words.
   *
   * Phrasing comes from SERP research rather than from what reads nicely:
   * people search "do I need all of them", "where do I check", "when does
   * the checklist unlock", not "requirement detail". Every answer is built
   * from this requirement's own record, so the set differs page to page
   * instead of being the same boilerplate 35 times.
   *
   * Written for a 13-year-old reader: short sentences, plain words, one idea
   * each. If a sentence needs a comma to survive, it gets split.
   */
  const faqs: { q: string; a: string; more?: React.ReactNode }[] = [];

  if (requirement.totalAvailable !== null && spare !== null && spare > 0) {
    faqs.push({
      q: `Do I need to find all ${amount(requirement, requirement.totalAvailable)}?`,
      a: `No. You only need ${amount(requirement, requirement.required)}. That leaves ${amount(requirement, spare)} spare, so you can skip the hardest ones and still hit 100%.`,
    });
  } else if (requirement.totalAvailable !== null) {
    faqs.push({
      q: `Do I need to find all ${amount(requirement, requirement.totalAvailable)}?`,
      a: `Yes. This is one of the requirements with no spare. You need every one of the ${amount(requirement, requirement.required)} to finish it.`,
    });
  }

  if (requirement.menuPath) {
    const seen = (requirement.evidence?.claims?.length ?? 0) > 0;
    faqs.push({
      q: "Where do I check my count in the game?",
      a:
        `Go to ${requirement.menuPath}. ` +
        (seen
          ? "We have read that screen in a real screenshot, so we know it is there."
          : "A guide told us this path. We have not seen it in a screenshot yet, so treat it as a strong hint."),
    });
  }

  faqs.push({
    q: "When does the 100% checklist unlock?",
    a: "After you finish the story. Everything you do before that still counts. You just cannot open the list until the story is over. That is why it helps to track it here while you play.",
  });

  faqs.push({
    q: "Why is there no percentage here?",
    a: "The game decides how much each item is worth, and nobody has worked those values out. A percentage would be a guess. So we show you a plain count instead.",
    more: (
      <>
        {" "}
        <Link href="/true-completion" className="underline hover:text-accent">
          Why there are two different numbers
        </Link>
        .
      </>
    ),
  });

  faqs.push({
    q: "Can I miss this and lock myself out?",
    a: "Not as far as we know. Guides agree that the 100% list can still be finished in free roam after the story. A few other things in the game can be missed for good, so check the missables page if you are early in the story.",
    more: (
      <>
        {" "}
        <Link href="/missables" className="underline hover:text-accent">
          See what you can miss
        </Link>
        .
      </>
    ),
  });

  faqs.push({
    q: "Do I need to sign up?",
    a: "No. Your ticks are saved in this browser, in the playthrough you have open. Nothing is sent to us and there is no account.",
  });

  if (requirement.totalAvailable === null) {
    faqs.push({
      q: "Why is there no total?",
      a: "No guide we read gives one. We would rather tell you that than make up a number.",
    });
  }

  return (
    <Container>
      <nav aria-label="Breadcrumb" className="pt-6 text-xs text-muted">
        <Link href="/gta-6-100-percent-completion" className="hover:text-accent">
          100% requirements
        </Link>
        <span aria-hidden="true"> › </span>
        <span>{group.name}</span>
      </nav>

      <h1 className="mt-1 text-2xl font-bold tracking-tight">
        GTA 6 {requirement.name}
      </h1>

      <p className="mt-2 text-sm text-muted">
        {requirement.type === "boolean"
          ? `One of the ${activeRequirementCount} requirements for 100% completion.`
          : `You need ${amount(requirement, requirement.required)}` +
            (requirement.totalAvailable !== null
              ? ` of the ${amount(requirement, requirement.totalAvailable)} in the game.`
              : ` in total.`)}
      </p>

      <div className="mt-2 mb-5 flex flex-wrap items-center gap-1.5">
        {needsVerificationBadge(
          requirement.verification.status as VerificationStatus,
        ) ? (
          <VerificationBadge
            status={requirement.verification.status as VerificationStatus}
          />
        ) : null}
        {isCrossChecked(requirement.evidence) ? (
          <CrossCheckedBadge
            agreement={requirement.evidence?.agreement ?? 0}
          />
        ) : null}
      </div>

      <RequirementTracker
        requirement={requirement}
        requiredMissionIds={requiredMissionIds}
      />

      {/* --- Facts box --- */}
      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">The facts</h2>
        <dl className="mt-2 divide-y divide-line rounded-lg border border-line bg-surface">
          <Fact label="Needed for 100%">
            {amount(requirement, requirement.required)}
          </Fact>

          <Fact label="In the game">
            {requirement.totalAvailable === null ? (
              <span className="text-muted">
                Not known — no source states a total
              </span>
            ) : (
              amount(requirement, requirement.totalAvailable)
            )}
          </Fact>

          {spare !== null && spare > 0 ? (
            <Fact label="You can skip">
              {amount(requirement, spare)}
            </Fact>
          ) : null}

          <Fact label="Where to read your count">
            {requirement.menuPath ? (
              <span>
                {requirement.menuPath}
                {(requirement.evidence?.claims?.length ?? 0) === 0 ? (
                  <span className="mt-1 block text-xs text-muted">
                    Reported by a guide, not yet confirmed from a screenshot
                    here.
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="text-muted">
                Not documented yet. The full 100% checklist is reported to
                appear under Progress → Stats → 100% Completion, and only
                after the story is finished — progress during the story still
                counts toward it — which is why tracking it here is useful
                before then.
              </span>
            )}
          </Fact>

          <Fact label="Counted as">
            {requirement.type === "boolean"
              ? "Done or not done"
              : requirement.type === "currency"
                ? "A running total of money"
                : "A running count"}
          </Fact>

          {requirement.derivedFrom === "missions" ? (
            <Fact label="How it is satisfied">
              Automatically, once all {requiredMissionIds.length} required
              missions are checked off
            </Fact>
          ) : null}

          <Fact label="Evidence">
            {independenceSummary(requirement.evidence?.agreement ?? 0, sources)}
          </Fact>
        </dl>

        {requirement.unlockNote ? (
          <p className="mt-3 text-muted">{requirement.unlockNote}</p>
        ) : null}
        {requirement.notes ? (
          <p className="mt-2 text-muted">{requirement.notes}</p>
        ) : null}

        {requirement.evidence && requirement.evidence.conflicts.length > 0 ? (
          <ul className="mt-3 space-y-1 rounded border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-warn">
            {requirement.evidence.conflicts.map((conflict) => (
              <li key={conflict}>{conflict}</li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* --- FAQ ---
          Built from one array so the FAQPage structured data below cannot
          drift from the visible text; Google only honours it when they
          match. `more` is rendered but deliberately left out of the markup,
          since a link is not part of an answer. */}
      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Questions</h2>
        <div className="mt-2 space-y-3">
          {faqs.map((entry) => (
            <Question key={entry.q} q={entry.q}>
              {entry.a}
              {entry.more}
            </Question>
          ))}
        </div>
      </section>

      <p className="mt-8 text-sm">
        <Link
          href="/gta-6-100-percent-completion"
          className="font-medium hover:text-accent"
        >
          ← All 35 requirements
        </Link>
      </p>

      {siblings.length > 0 ? (
        <section className="mt-6 text-sm">
          <h2 className="text-base font-semibold">
            Others in {group.name}
          </h2>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {siblings.map((entry) => (
              <li key={entry.id}>
                <Link
                  href={`/requirements/${requirementSlug(entry.id)}`}
                  className="row-tap inline-flex items-center rounded-full border border-line px-2.5 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  {entry.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <SubmitEvidence
        entityId={requirement.id}
        entityName={requirement.name}
        path={`/requirements/${slug}`}
        contentVersion={manifest.contentVersion}
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={breadcrumbJsonLd([
          { name: "100% requirements", path: "/gta-6-100-percent-completion" },
          { name: requirement.name, path: `/requirements/${slug}` },
        ])}
      />

      {/* Same array as the visible questions above, so the two cannot
          disagree. Only emitted where the page is indexable: marking up an
          FAQ on a noindex page is pointless. */}
      {requirementPageIsIndexable(requirement) ? (
        <JsonLd data={faqJsonLd(faqs)} />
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
    <div className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:gap-3">
      <dt className="shrink-0 text-muted/80 sm:w-48">{label}</dt>
      <dd className="min-w-0 flex-1 tabular-nums">{children}</dd>
    </div>
  );
}

function Question({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="font-medium">{q}</h3>
      <p className="mt-0.5 text-muted">{children}</p>
    </div>
  );
}
