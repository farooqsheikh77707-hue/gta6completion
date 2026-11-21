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
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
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

      {/* --- FAQ --- */}
      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Questions</h2>
        <div className="mt-2 space-y-3">
          {requirement.totalAvailable !== null && spare !== null && spare > 0 ? (
            <Question
              q={`Do I need all ${amount(requirement, requirement.totalAvailable)}?`}
            >
              No. {amount(requirement, requirement.required)} is enough, so{" "}
              {amount(requirement, spare)} are spare. You can leave the
              awkward ones.
            </Question>
          ) : null}

          <Question q="Does this show a percentage?">
            No. The game weights its requirements internally and that weighting
            has never been proven, so turning this into a percentage would mean
            inventing the weights.{" "}
            <Link href="/true-completion" className="underline hover:text-accent">
              Why there are two different numbers
            </Link>
            .
          </Question>

          <Question q="Do I need an account?">
            No. Your count is saved in this browser, in whichever playthrough
            is active, and never sent anywhere.
          </Question>

          {requirement.totalAvailable === null ? (
            <Question q="Why is there no total?">
              Because no source we read states one. We would rather say that
              than publish a number nobody can support.
            </Question>
          ) : null}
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
