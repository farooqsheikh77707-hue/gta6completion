import type { Metadata } from "next";

import {
  LastVerified,
  MethodologySummary,
  RelatedCategories,
} from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { Tracker, TrackerControls } from "@/components/Tracker";
import {
  getActivityGroups,
  getAllGroups,
  getCollectibleGroups,
  getManifest,
  toSlimGroups,
} from "@/lib/content";
import { aggregateIsIndexable } from "@/lib/indexable";
import {
  buildPageMetadata,
  formatDate,
  itemListJsonLd,
} from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const TITLE = "Lista de misiones secundarias y actividades de GTA 6";
const DESCRIPTION =
  "Lista de misiones secundarias y actividades de GTA 6, con cuáles cuentan para el 100% y cuáles son opcionales.";
const PATH = "/actividades";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: aggregateIsIndexable(getActivityGroups()).indexable,
});

export default function ActivitiesPage() {
  const manifest = getManifest();
  const activities = getActivityGroups();

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        Lista de misiones secundarias y actividades de GTA 6
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Misiones secundarias y actividades, con las que cuentan para el 100%
        separadas de los extras opcionales.
      </p>

      <TrackerControls />

      <Tracker
        allGroups={toSlimGroups(getAllGroups())}
        displayGroups={activities}
        lastVerified={formatDate(manifest.updatedAt)}
      />

      {activities.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
          Aquí todavía no hay nada publicado. Las actividades aparecen a medida
          que se confirma cada una en el juego.
        </p>
      ) : null}

      <RelatedCategories categories={getCollectibleGroups()} />
      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={itemListJsonLd(TITLE, PATH, activities)} />
      <JsonLd data={pageGraphJsonLd([{ name: "Actividades", path: PATH }])} />
    </Container>
  );
}
