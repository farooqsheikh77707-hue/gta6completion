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
import { displayName } from "@/lib/display-name";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const TITLE = "Qué hacer ahora en GTA 6";
const DESCRIPTION =
  "Dile en qué capítulo estás y qué buscas, y te dice qué hacer ahora a partir de tu propio progreso marcado, empezando por lo que puedes perder.";
const PATH = "/que-hacer-ahora";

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
        ¿Y ahora qué hago?
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        La mayoría de los trackers te dan una lista y te dejan solo con ella.
        Este lee lo que ya has marcado y te dice qué vale la pena hacer ahora,
        empezando por todo lo que podrías perder, porque las misiones no se
        pueden repetir.
      </p>

      <TrackerControls />

      <Planner
        requirementGroups={getRequirementGroups()}
        missionChapters={getMissionGroups()}
        // Category names are English in the data; translated here, on the
        // server, so the planner's suggestion titles read in Spanish without
        // shipping the prose dictionary to the client.
        otherGroups={[...getCollectibleGroups(), ...getActivityGroups()].map(
          (group) => ({ ...group, name: displayName(group.name) }),
        )}
        missables={getMissables()}
        requiredMissionIds={getRequiredMissionIds()}
      />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Cómo decide</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
          <li>
            <strong className="text-ink">Todo lo que podrías perder</strong> y,
            dentro de eso, los avisos establecidos antes que los que están en
            disputa.
          </li>
          <li>
            <strong className="text-ink">Avance de la historia</strong>: la
            siguiente misión sin marcar del capítulo que hayas elegido.
          </li>
          <li>
            <strong className="text-ink">100% oficial</strong>: requisitos sin
            cumplir, primero los que tienen menos pendiente, porque terminar
            algo al que le faltan dos es mejor que empezar algo al que le
            faltan doscientos.
          </li>
          <li>
            <strong className="text-ink">Ya empezado</strong>: categorías que
            llevas a medias.
          </li>
        </ol>
        <p className="mt-2 text-muted">
          Cada sugerencia dice por qué está ahí. Tres de los niveles de
          nuestro propio plan necesitan datos que nadie ha publicado todavía
          (proximidad, rutas y dependencias de desbloqueo), y la página los
          enumera en lugar de fingir que los consejos ya los tienen en cuenta.
        </p>
      </section>

      <p className="mt-6 text-sm">
        <Link href="/que-se-puede-perder" className="font-medium hover:text-accent">
          Lo que puedes perder →
        </Link>
      </p>

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "¿Y ahora qué hago?", path: PATH }])} />
    </Container>
  );
}
