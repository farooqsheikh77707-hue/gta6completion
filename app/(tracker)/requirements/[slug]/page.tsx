import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { VerificationBadge, CrossCheckedBadge } from "@/components/Badge";
import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import type { FaqEntry } from "@/components/Faq";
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
import { PATHS, PENDING_PATHS, requirementPath } from "@/lib/paths";
import {
  findRequirement,
  requirementSlug,
  requirementSpare,
} from "@/lib/requirements";
import type { Requirement } from "@/lib/requirements";
import {
  requirementCounter,
  requirementMenuPath,
  requirementGroupName,
  requirementName,
  requirementNameEn,
  requirementStrategy,
} from "@/lib/requirement-copy";
import { buildPageMetadata } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site-config";
import { fill, ui } from "@/lib/ui";
import { formatCount } from "@/lib/locale";
import {
  independenceSummary,
  isCrossChecked,
  needsVerificationBadge,
} from "@/lib/types";
import type { VerificationStatus } from "@/lib/types";
import { pageGraphJsonLd } from "@/lib/structured-data";

type RouteParams = { slug: string };

export function generateStaticParams(): RouteParams[] {
  return getRequirementGroups()
    .flatMap((group) => group.requirements)
    .filter((requirement) => requirement.status === "active")
    .map((requirement) => ({ slug: requirementSlug(requirement.id) }));
}

export const dynamicParams = false;

const COPY = ui.requirementPage;

/**
 * Money keeps its `en-US` grouping; counts take the Spanish locale.
 *
 * Deliberate, and the same split the rest of the site uses: the dollar
 * figures quote the game's own menus, which show `$100,000`. The counts are
 * ours to format, so they go through `formatCount` and come out as Spanish
 * expects — see `lib/locale.ts`.
 */
function amount(requirement: Requirement, value: number): string {
  return requirement.type === "currency"
    ? `$${value.toLocaleString("en-US")}`
    : formatCount(value);
}

/**
 * Google shows roughly 65 characters, and several requirement names are long
 * enough to blow that on their own. The suffix is dropped rather than letting
 * the name be the thing that gets cut.
 */
function titleFor(requirement: Requirement): string {
  const name = requirementName(requirement);
  const full = `GTA 6: ${name}, cuántos necesitas`;
  return full.length <= 65 ? full : `GTA 6: ${name}`;
}

/**
 * Written per requirement rather than from one template, because the useful
 * fact differs: sometimes it is the spare count, sometimes that there are no
 * spares, sometimes that nobody knows the total.
 */
function descriptionFor(requirement: Requirement): string {
  const name = requirementName(requirement);
  const need = amount(requirement, requirement.required);
  const spare = requirementSpare(requirement);

  if (requirement.type === "boolean") {
    return (
      `Qué significa «${name}» para el 100% de GTA 6, cómo se cumple y con ` +
      `qué respaldo lo publicamos. Llévalo sin cuenta y sin registro.`
    );
  }

  if (requirement.totalAvailable === null) {
    return (
      `En GTA 6 hacen falta ${need} para ${name}. Ninguna fuente que hemos ` +
      `leído da un total, así que el techo no se sabe. Lleva tu cuenta aquí.`
    );
  }

  const total = amount(requirement, requirement.totalAvailable);

  if (spare !== null && spare > 0) {
    return (
      `En GTA 6 hacen falta ${need} de ${total} para ${name}, así que te ` +
      `sobran ${amount(requirement, spare)} y puedes saltarte los que peor ` +
      `se te den. Lleva tu cuenta y mira lo que falta.`
    );
  }

  return (
    `En GTA 6 hacen falta los ${total} para ${name}: este requisito no tiene ` +
    `margen. Lleva tu cuenta y mira lo que falta.`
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
    path: requirementPath(slug),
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
  const strategy = requirementStrategy(requirement);
  const counter = requirementCounter(requirement);
  const menuPath = requirementMenuPath(requirement);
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
   * people search "cuántos necesito", "dónde lo veo", "cuáles me puedo
   * saltar", not "requirement detail".
   *
   * Rebuilt after a content audit measured these as the thinnest pages on the
   * site — 9% of the text unique to the page, against 32% for the rare cars
   * and 57% for the card sets. The cause was here. The old set asked four
   * questions whose answers were identical on all 35 pages (when the list
   * unlocks, why there is no percentage, can I lock myself out, do I need an
   * account) and only two that varied. Thirty-five pages mostly agreeing with
   * each other is the definition of a thin page family, however good any one
   * answer is.
   *
   * So the ordering is now deliberate: the questions whose answers come from
   * this requirement's own record go first and outnumber the shared ones, and
   * the two shared questions that said least per page — the percentage
   * explanation and the account question, both of which belong on the hub and
   * are linked from it — are gone rather than repeated 35 times.
   *
   * Written for a 13-year-old reader: short sentences, plain words, one idea
   * each. If a sentence needs a comma to survive, it gets split.
   */
  const faqs: FaqEntry[] = [];
  const need = amount(requirement, requirement.required);

  if (requirement.totalAvailable !== null && spare !== null && spare > 0) {
    const total = amount(requirement, requirement.totalAvailable);
    faqs.push({
      q: fill(COPY.faqAllQ, { total }),
      a: fill(COPY.faqAllNo, {
        required: need,
        spare: amount(requirement, spare),
      }),
    });
    /*
     * The highest-intent question in the niche, per the SERP research in
     * docs/competitor-research/gap-analysis.md, and one no competitor
     * answers: they publish the total, not the margin. The answer is
     * specific to this requirement because the margin is.
     */
    faqs.push({
      q: COPY.faqSpareStrategyQ,
      a: fill(COPY.faqSpareStrategyA, {
        required: need,
        spare: amount(requirement, spare),
      }),
    });
  } else if (requirement.totalAvailable !== null) {
    faqs.push({
      q: fill(COPY.faqAllQ, {
        total: amount(requirement, requirement.totalAvailable),
      }),
      a: fill(COPY.faqAllYes, { required: need }),
    });
    faqs.push({
      q: COPY.faqNoMarginQ,
      a: fill(COPY.faqNoMarginA, { required: need }),
    });
  }

  // Money requirements are a different kind of thing, and the question people
  // ask about them is different too.
  if (requirement.type === "currency") {
    faqs.push({
      q: COPY.faqMoneyQ,
      a: fill(COPY.faqMoneyA, { required: need }),
    });
  }

  if (requirement.menuPath) {
    const seen = (requirement.evidence?.claims?.length ?? 0) > 0;
    faqs.push({
      q: COPY.faqWhereQ,
      // The Spanish path, same as the facts table. An FAQ answer telling a
      // Spanish reader to open an English menu was the original bug here.
      a: fill(seen ? COPY.faqWhereSeen : COPY.faqWhereReported, {
        path: menuPath ?? requirement.menuPath,
      }),
    });
  }

  if (requirement.totalAvailable === null) {
    faqs.push({ q: COPY.faqNoTotalQ, a: COPY.faqNoTotalA });
  }

  // The two that genuinely belong on every requirement page: both are asked
  // about individual requirements, not just about the list as a whole.
  faqs.push({ q: COPY.faqUnlockQ, a: COPY.faqUnlockA });

  faqs.push({
    q: COPY.faqMissQ,
    a: COPY.faqMissA,
    more: (
      <>
        {" "}
        <Link
          href={PENDING_PATHS.missables}
          className="underline hover:text-accent"
        >
          {COPY.faqMissLink}
        </Link>
        .
      </>
    ),
  });

  return (
    <Container>
      <nav aria-label="Breadcrumb" className="pt-6 text-xs text-muted">
        <Link href={PATHS.completion} className="hover:text-accent">
          {COPY.breadcrumb}
        </Link>
        <span aria-hidden="true"> › </span>
        <span>{requirementGroupName(group)}</span>
      </nav>

      <h1 className="mt-1 text-page-title">
        GTA 6: {requirementName(requirement)}
      </h1>

      <p className="mt-2 text-sm text-muted">
        {requirement.type === "boolean"
          ? fill(COPY.oneOf, { total: formatCount(activeRequirementCount) })
          : requirement.totalAvailable !== null
            ? fill(COPY.needOf, {
                required: amount(requirement, requirement.required),
                total: amount(requirement, requirement.totalAvailable),
              })
            : fill(COPY.needTotal, {
                required: amount(requirement, requirement.required),
              })}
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
        <h2 className="text-base font-semibold">{COPY.factsHeading}</h2>
        <dl className="mt-2 divide-y divide-line rounded-lg border border-line bg-surface">
          <Fact label={COPY.factNeeded}>
            {amount(requirement, requirement.required)}
          </Fact>

          <Fact label={COPY.factInGame}>
            {requirement.totalAvailable === null ? (
              <span className="text-muted">{COPY.totalUnknown}</span>
            ) : (
              amount(requirement, requirement.totalAvailable)
            )}
          </Fact>

          {spare !== null && spare > 0 ? (
            <Fact label={COPY.factSkip}>{amount(requirement, spare)}</Fact>
          ) : null}

          <Fact label={COPY.factWhereToRead}>
            {requirement.menuPath ? (
              <span>
                {/*
                  Ours in Spanish, the guide's in English underneath.

                  Both, because either alone is wrong here. The English alone
                  left a Spanish page telling a reader to open "Progress →
                  Animals", and it also contradicted the Spanish path in the
                  prose two sections below. The Spanish alone would imply we
                  had read that label in the game, and we have not — nobody
                  here has seen GTA 6's Spanish menus, so our wording is a
                  translation of a reported path, not a confirmed label.
                */}
                {menuPath ?? requirement.menuPath}
                {menuPath ? (
                  <span className="mt-1 block text-xs text-muted">
                    {fill(COPY.menuInEnglish, { path: requirement.menuPath })}
                  </span>
                ) : null}
                {(requirement.evidence?.claims?.length ?? 0) === 0 ? (
                  <span className="mt-1 block text-xs text-muted">
                    {COPY.menuUnconfirmed}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="text-muted">{COPY.menuUnknown}</span>
            )}
          </Fact>

          <Fact label={COPY.factCountedAs}>
            {requirement.type === "boolean"
              ? COPY.countedBoolean
              : requirement.type === "currency"
                ? COPY.countedCurrency
                : COPY.countedCount}
          </Fact>

          {requirement.derivedFrom === "missions" ? (
            <Fact label={COPY.factHowSatisfied}>
              {fill(COPY.satisfiedFromMissions, {
                count: formatCount(requiredMissionIds.length),
              })}
            </Fact>
          ) : null}

          {/*
            The English name, which is new and earns its row twice over.
            Every source this site cites publishes in English, so a reader
            checking our count against one of them needs the term they use.
            And it is the honest way to show an unconfirmed translation: our
            Spanish in the heading, what it came from here.
          */}
          <Fact label={COPY.factNameInGuides}>
            <span>
              {requirementNameEn(requirement)}
              <span className="mt-1 block text-xs text-muted">
                {COPY.nameInGuidesHint}
              </span>
            </span>
          </Fact>

          <Fact label={COPY.factEvidence}>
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

      {/*
        Our own writing about this requirement, which is the section the
        content audit said was missing.

        The page already held every number worth knowing — required, total,
        margin, menu path, evidence — and said nothing about what any of it
        meant. The numbers differ wildly across the 35: ten requirements have
        no margin at all, one has 155 spare, two have no known total, and four
        are measured in dollars rather than things. That variety is real
        editorial material and it was going unused.

        The rule this copy is written under is in docs/content-guidelines.md:
        it may restate a published number, say what the number implies about
        when or whether to bother, and compare it to the other 34. It may not
        add a fact about the game that no source states.
      */}
      {strategy ? (
        <section className="mt-8 text-sm">
          <h2 className="text-base font-semibold">{COPY.strategyHeading}</h2>
          <p className="mt-2 text-muted">{strategy}</p>
        </section>
      ) : null}

      {/*
        A second section on a different axis, not more of the first.
        Lengthening the margin paragraph would have been padding; which menu
        screen a count lives on, and which other requirements share it, is a
        separate useful fact that falls out of the `menuPath` values and that
        no competitor publishes.
      */}
      {counter ? (
        <section className="mt-6 text-sm">
          <h2 className="text-base font-semibold">{COPY.counterHeading}</h2>
          <p className="mt-2 text-muted">{counter}</p>
        </section>
      ) : null}

      {/* --- FAQ ---
          The shared component renders the questions and emits the matching
          FAQPage markup from the same array, so the two cannot drift. */}
      <Faq
        path={requirementPath(slug)}
        entries={faqs}
        structured={requirementPageIsIndexable(requirement)}
      />

      <p className="mt-8 text-sm">
        <Link href={PATHS.completion} className="font-medium hover:text-accent">
          {fill(COPY.backToAll, { total: formatCount(activeRequirementCount) })}
        </Link>
      </p>

      {siblings.length > 0 ? (
        <section className="mt-6 text-sm">
          <h2 className="text-base font-semibold">
            {fill(COPY.othersIn, { group: requirementGroupName(group) })}
          </h2>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {siblings.map((entry) => (
              <li key={entry.id}>
                <Link
                  href={requirementPath(requirementSlug(entry.id))}
                  className="row-tap inline-flex items-center rounded-full border border-line px-2.5 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  {requirementName(entry)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <SubmitEvidence
        entityId={requirement.id}
        entityName={requirementName(requirement)}
        path={requirementPath(slug)}
        contentVersion={manifest.contentVersion}
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: ui.nav.links.official100, path: PATHS.completion },
          { name: requirementName(requirement), path: requirementPath(slug) },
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

/* `Question` lived here until the FAQ moved to components/Faq.tsx, which
   renders the questions and their FAQPage markup from one array. */
