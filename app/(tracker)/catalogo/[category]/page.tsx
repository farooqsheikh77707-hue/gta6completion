import { cataloguePath } from "@/lib/paths";
import { catalogueIdForSlug, publicCatalogueSlug } from "@/lib/public-slugs";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  CategoryBreakdown,
  CategoryEvidence,
  CategoryTracking,
} from "@/components/CategoryDetail";
import { Faq } from "@/components/Faq";
import type { FaqEntry } from "@/components/Faq";
import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { Tracker, TrackerControls } from "@/components/Tracker";
import {
  getAllGroups,
  getCatalogueGroup,
  getCatalogueGroups,
  getManifest,
  getRequirementGroups,
  toSlimGroups,
} from "@/lib/content";
import { catalogueGroupIsIndexable } from "@/lib/indexable";
import { nameInSentence } from "@/lib/item-label";
import { displayName } from "@/lib/display-name";
import { requirementMenuPath } from "@/lib/requirement-copy";
import { buildPageMetadata, formatDate } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";
import { ExploreLinks } from "@/components/ExploreLinks";

type RouteParams = { category: string };

export function generateStaticParams(): RouteParams[] {
  return getCatalogueGroups()
    .filter((group) => group.slug !== null)
    .map((group) => ({ category: publicCatalogueSlug(group.slug as string) }));
}

export const dynamicParams = false;

/**
 * The Spanish words a sentence about one category's count needs.
 *
 * Spanish agrees in gender and English does not: "how many weapons" is
 * "cuántas armas" but "how many vehicles" is "cuántos vehículos". And
 * "equipment" is a mass noun in both languages, so it is counted as items of
 * equipment. Keyed by id because the name is data; an unknown id gets the
 * masculine plural, which is right for most of what the catalogue holds.
 */
function countWords(group: { id: string; name: string }) {
  const lower = nameInSentence(group.name);
  const feminine = group.id === "weapons";
  return {
    how: feminine ? "cuántas" : "cuántos",
    noun: group.id === "equipment" ? `objetos de ${lower}` : lower,
    all: feminine ? "todas" : "todos",
    allThe: feminine ? "todas las" : "todos los",
    each: feminine ? "una" : "uno",
  };
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { category } = await params;
  const group = getCatalogueGroup(catalogueIdForSlug(category));

  if (!group) return { title: "Página no encontrada", robots: { index: false } };

  const words = countWords(group);

  return buildPageMetadata({
    title: `¿${capitalise(words.how)} ${words.noun} hay en GTA 6?`,
    // Written for the search result rather than taken from the blurb: the
    // blurb explains the nuance, which is what the page is for, but what
    // someone searching needs first is the number.
    description:
      `${capitalise(words.how)} ${words.noun} hay en GTA 6` +
      (group.total === null ? "" : ` (${group.total} en total)`) +
      `, ${words.how} pide de verdad el requisito del 100% y de qué se compone ese total.`,
    path: cataloguePath(group.slug),
    indexable: catalogueGroupIsIndexable(group).indexable,
  });
}

export default async function CatalogueCategoryPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { category } = await params;
  const group = getCatalogueGroup(catalogueIdForSlug(category));

  if (!group) notFound();

  const manifest = getManifest();
  const hasItems = group.items.some((item) => item.status === "active");

  // The 100% requirement this category is counted through, for the "do I need
  // all of them" and "where do I check" answers.
  const requirement = group.trackedVia
    ? getRequirementGroups()
        .flatMap((entry) => entry.requirements)
        .find((entry) => entry.id === group.trackedVia)
    : undefined;

  const words = countWords(group);
  const name = displayName(group.name);

  /*
   * Written to the queries people actually use for these pages — "how many
   * vehicles are in GTA 6", "gta 6 all animals list", "do I need to scan
   * every vehicle" — and at a 13-year-old's reading level. Every answer comes
   * from this group's own record, so no page repeats another.
   */
  const faqs: FaqEntry[] = [];

  /*
   * Only the class rows divide the total.
   *
   * This counted every breakdown row and told readers the 277 vehicles were
   * "made up of 7 smaller groups". Two of those seven are a restatement of
   * the 277 itself and a separate 280 that do not count toward it, so the
   * real answer is five.
   */
  const classParts = group.breakdown.filter((part) => part.role === "class");
  const dividingParts =
    classParts.length > 0 ? classParts : group.breakdown.filter((p) => p.role === null);

  faqs.push({
    q: `¿${capitalise(words.how)} ${words.noun} hay en GTA 6?`,
    a:
      group.total === null
        ? `Ninguna guía que hayamos leído da todavía un total. Preferimos decírtelo antes que inventarnos uno.`
        : `${group.total}${group.totalConfirmed ? "" : ", hasta donde se ha contado"}. ` +
          (dividingParts.length > 0
            ? `Esa cifra se compone de ${dividingParts.length} grupos más pequeños, que tienes arriba.`
            : `Es la cifra en la que coinciden nuestras fuentes.`),
  });

  if (requirement && requirement.totalAvailable !== null) {
    const spare = requirement.totalAvailable - requirement.required;
    faqs.push({
      q: `¿Necesito ${words.all} para el 100%?`,
      a:
        spare > 0
          ? `No. La lista del 100% solo pide ${requirement.required} de ${requirement.totalAvailable}. Eso deja ${spare} que te puedes saltar.`
          : `Sí. La lista del 100% pide ${words.allThe} ${requirement.required}, así que no hay margen para saltarte nada.`,
    });
  }

  if (requirement?.menuPath) {
    faqs.push({
      q: "¿Dónde veo mi cuenta en el juego?",
      a: `Ve a ${requirementMenuPath(requirement) ?? requirement.menuPath}. Esta ruta nos la dio una guía, así que tómala como una pista sólida, no como algo seguro.`,
    });
  }

  if (!hasItems) {
    faqs.push({
      q: `¿Por qué aquí no hay una lista de ${words.allThe} ${words.noun}?`,
      a: `Porque nadie ha publicado todavía una lista verificada. Sabemos el total y ${words.how} necesitas, pero no el nombre de cada ${words.each}. Una lista inventada sería peor que ninguna, así que esta página te da las cifras y te dice de dónde salen. La lista aparecerá aquí cuando existan registros reales.`,
    });
  }

  if (group.evidence && group.evidence.agreement > 0) {
    faqs.push({
      q: "¿De dónde salen estas cifras?",
      a: `De ${group.evidence.agreement} ${group.evidence.agreement === 1 ? "guía publicada que coincide" : "guías publicadas que coinciden entre sí"}. No las hemos comprobado en nuestra propia partida, y no podemos saber si esas guías contaron por separado o se copiaron unas a otras, así que no decimos que sean independientes.`,
    });
  }

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        {name} de GTA 6
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        {group.blurb ?? `${capitalise(words.how)} ${words.noun} hay.`}
      </p>

      {/* The tracker only appears once there is something to tick. */}
      {hasItems ? (
        <>
          <TrackerControls />
          <Tracker
            allGroups={toSlimGroups(getAllGroups())}
            displayGroups={[group]}
            lastVerified={formatDate(manifest.updatedAt)}
          />
        </>
      ) : null}

      <CategoryBreakdown group={group} />
      <CategoryEvidence group={group} />
      {/* Vehicles are the one catalogue domain with named records behind the
          count. Animals and weapons still have none, and say so. */}
      <CategoryTracking
        group={group}
        records={
          group.id === "vehicles"
            ? { href: "/vehiculos", label: "Ver los 558 vehículos por su nombre" }
            : null
        }
      />

      <Faq path={cataloguePath(group.slug)}
        entries={faqs}
        structured={catalogueGroupIsIndexable(group).indexable}
      />

      <SubmitEvidence
        entityId={group.id}
        entityName={name}
        path={cataloguePath(group.slug)}
        contentVersion={manifest.contentVersion}
      />

      <ExploreLinks
        heading="Más del catálogo"
        links={getCatalogueGroups()
          .filter((other) => other.slug !== null && other.id !== group.id)
          .map((other) => ({
            href: cataloguePath(other.slug),
            label: displayName(other.name),
          }))}
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: "Catálogo", path: "/catalogo" },
          { name, path: cataloguePath(group.slug) },
        ])}
      />
    </Container>
  );
}
