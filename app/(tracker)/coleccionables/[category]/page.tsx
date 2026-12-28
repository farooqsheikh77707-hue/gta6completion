import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  CategoryBreakdown,
  CategoryEvidence,
  CategoryTracking,
} from "@/components/CategoryDetail";
import {
  LastVerified,
  MethodologySummary,
  RelatedCategories,
} from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { Tracker, TrackerControls } from "@/components/Tracker";
import {
  getAllGroups,
  getCollectibleGroup,
  getCollectibleGroups,
  getManifest,
  getRequirementGroups,
  getSources,
  toSlimGroups,
} from "@/lib/content";
import { groupIsIndexable } from "@/lib/indexable";
import { nameInSentence } from "@/lib/item-label";
import { displayName } from "@/lib/display-name";
import {
  buildPageMetadata,
  formatDate,
  itemListJsonLd,
} from "@/lib/seo";
import { CardSetTable } from "@/components/CardSetTable";
import { CategoryGuide } from "@/components/CategoryGuide";
import { Container } from "@/components/Container";
import { LandmarkPhoto } from "@/components/LandmarkPhoto";
import { SetSizeChart } from "@/components/SetSizeChart";
import { SourceThresholdChart } from "@/components/SourceThresholdChart";
import type { TrackedGroup } from "@/lib/types";
import { pageGraphJsonLd } from "@/lib/structured-data";

type RouteParams = { category: string };

export function generateStaticParams(): RouteParams[] {
  return getCollectibleGroups()
    .filter((group) => group.slug !== null)
    .map((group) => ({ category: group.slug as string }));
}

/** Nothing outside generateStaticParams is a real category. */
export const dynamicParams = false;

function titleFor(name: string): string {
  return `${displayName(name)} de GTA 6: ubicaciones y lista`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { category } = await params;
  const group = getCollectibleGroup(category);

  if (!group) {
    return { title: "Categoría no encontrada", robots: { index: false } };
  }

  return buildPageMetadata({
    title: titleFor(group.name),
    description:
      group.blurb ??
      `Lista y pistas de ubicación para cada elemento de ${nameInSentence(group.name)} en GTA 6, con cuántos hay confirmados hasta ahora.`,
    path: `/coleccionables/${group.slug}`,
    // Each category earns its own indexing.
    indexable: groupIsIndexable(group).indexable,
  });
}

export default async function CollectibleCategoryPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { category } = await params;
  const group = getCollectibleGroup(category);

  if (!group) notFound();

  const manifest = getManifest();
  const related = getCollectibleGroups().filter((other) => other.id !== group.id);

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        {titleFor(group.name)}
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        {group.blurb ??
          `Cada elemento de ${nameInSentence(group.name)} que hemos confirmado, con una pista de ubicación para cada uno.`}
      </p>

      {/* The guide comes before the checklist on purpose: someone arriving
          from a search wants to know how to recognise the thing, not a
          filter row. */}
      <CategoryGuide
        sections={group.guide}
        sources={getSources()}
        categoryName={group.name}
      />

      {/*
        Three photographs, each illustrating a sentence in the guide above.

        The guide says cards sit indoors on counters and shelves, and that
        duplicates sell at pawn shops. A strip of shops and a roadside store
        are what "indoors" means here, and the pawn shop is where the money
        comes from. None of them is decoration: a reader who has not played
        does not know what a Leonida shop front looks like.

        What is deliberately absent is a picture of a card. Those are
        Rockstar's artwork and not ours to publish, which is why this is
        three locations rather than eighteen set covers.
      */}
      {group.id === "collectible-card-sets" ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <LandmarkPhoto
            place="place-cipher-mall"
            context="buscar cartas en las tiendas"
          />
          <LandmarkPhoto
            place="place-country-store"
            context="buscar cartas en las tiendas"
          />
          <div className="sm:col-span-2">
            <LandmarkPhoto
              place="place-pawn-and-gun"
              context="vender las cartas repetidas"
            />
          </div>
        </div>
      ) : null}

      {/* Where a category's parts differ in size, the chart makes the
          "skip the biggest" advice obvious in a way the sentence does not. */}
      {group.id === "collectible-card-sets" ? (
        <SetSizeChart
          sets={group.breakdown}
          skipCount={3}
          // Not "the three longest": five sets hold 36 cards each, so there
          // is no identifiable three. The chart marks all five and the
          // legend says how many of them to drop.
          caption="Cada set tiene un tamaño distinto, y solo necesitas quince de los dieciocho. Dejar tres de los cinco más grandes es la diferencia entre buscar 372 cartas y 480."
        />
      ) : null}

      {/*
       * Styles is fed by two sources and needs 70 of 79, so "can I just do the
       * watches?" is the question the page gets asked. Prose answers it in
       * three sentences of arithmetic; two bars under a threshold line answer
       * it at a glance.
       *
       * Both figures come from the category breakdown rather than being
       * written in, so the chart cannot drift from the numbers above it. The
       * watches part is found by name and everything else is the scans, which
       * is how the breakdown is actually shaped.
       */}
      {group.id === "styles" ? <StylesThreshold group={group} /> : null}

      {/* The card sets carry a type and a skippability that a plain
          name-and-number list cannot show, so they get their own table.
          Every other category is still the simple list. */}
      {group.id === "collectible-card-sets" ? (
        <CardSetTable group={group} required={15} />
      ) : (
        <CategoryBreakdown
          group={group}
          heading={`${displayName(group.name)}: ${group.breakdown.length} en total`}
        />
      )}

      <h2 id="lista" className="mt-10 text-section">
        Lleva la cuenta de tus {nameInSentence(group.name)}
      </h2>

      <div className="mt-4">
        <TrackerControls />
      </div>

      <Tracker
        allGroups={toSlimGroups(getAllGroups())}
        displayGroups={[group]}
        lastVerified={formatDate(manifest.updatedAt)}
      />

      <CategoryEvidence group={group} />
      {/* Once a category's items are published one by one, the tracking note
          points at the list above instead of saying there is none. */}
      <CategoryTracking
        group={group}
        records={
          group.items.length > 0
            ? { href: "#lista", label: "Ir a la lista de esta página" }
            : null
        }
      />

      <SubmitEvidence
        entityId={group.id}
        entityName={displayName(group.name)}
        path={`/coleccionables/${group.slug}`}
        contentVersion={manifest.contentVersion}
      />

      <RelatedCategories categories={related} />
      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={itemListJsonLd(
          titleFor(group.name),
          `/coleccionables/${group.slug}`,
          [group],
        )}
      />
      <JsonLd
        data={pageGraphJsonLd([
          { name: "Coleccionables", path: "/coleccionables" },
          { name: displayName(group.name), path: `/coleccionables/${group.slug}` },
        ])}
      />
    </Container>
  );
}

/**
 * Splits the Styles breakdown into its two real sources and charts them.
 *
 * The four parts are three kinds of magazine scan plus the watches, so the
 * split is "the watches" against "everything else". Found by name rather than
 * by position, and the chart is skipped entirely if the shape is not what we
 * expect — a chart built on a guess about someone else's data is worse than no
 * chart.
 */
function StylesThreshold({ group }: { group: TrackedGroup }) {
  const parts = group.breakdown.filter(
    (part): part is TrackedGroup["breakdown"][number] & { total: number } =>
      part.total !== null,
  );
  if (parts.length < 2) return null;

  const watches = parts.find((part) => /watch/i.test(part.name));
  const scans = parts.filter((part) => part !== watches);
  if (!watches || scans.length === 0) return null;

  const scanTotal = scans.reduce((n, part) => n + part.total, 0);
  const total = scanTotal + watches.total;

  /*
   * The threshold is the 100% requirement, not the catalogue total.
   *
   * My first version read `group.total`, which is the 79 styles that exist,
   * not the 70 you need — so the comparison said 79 of 79, found no slack and
   * silently drew nothing. The number lives on the requirement the category is
   * tracked through, which is what `trackedVia` points at.
   */
  const requirement = group.trackedVia
    ? getRequirementGroups()
        .flatMap((rg) => rg.requirements)
        .find((r) => r.id === group.trackedVia && r.status === "active")
    : undefined;

  const required = requirement?.required ?? null;
  if (required === null || required >= total) return null;

  return (
    <SourceThresholdChart
      threshold={required}
      sources={[
        {
          label: "Escaneos de revistas",
          value: scanTotal,
          detail: scans.map((part) => part.total).join(" + "),
        },
        {
          label: displayName(watches.name),
          value: watches.total,
          detail: "sobre todo, operaciones de bandas",
        },
      ]}
      caption={`Necesitas ${required} de los ${total}. Aunque escanees todas las revistas, te siguen faltando ${required - scanTotal} relojes; y aunque consigas todos los relojes, te siguen faltando ${required - watches.total} escaneos.`}
    />
  );
}
