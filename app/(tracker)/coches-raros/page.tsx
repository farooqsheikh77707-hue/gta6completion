import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LastVerified } from "@/components/InfoSections";
import { StandoutChecklist } from "@/components/StandoutChecklist";
import { getManifest, getVehicles } from "@/lib/content";
import {
  byArea,
  disputedStandouts,
  standoutHref,
  vehicleHref,
  vehicleTotals,
} from "@/lib/vehicles";
import { buildPageMetadata } from "@/lib/seo";
import { agreementLabel } from "@/lib/agreement";
import { PATHS } from "@/lib/paths";
import { termWithGloss, ui } from "@/lib/ui";
import {
  itemListNode,
  listId,
  pageGraphJsonLd,
} from "@/lib/structured-data";

/**
 * The standout one-offs, grouped by where they are.
 *
 * Grouped by area rather than listed alphabetically because that is how
 * somebody uses this: they are in Port Gellhorn and want to know what is
 * worth a detour. Alphabetical would be a list to read; by area is a list to
 * act on.
 *
 * Every one carries a location, which is the opposite of the base models.
 * A one-off sits in a fixed spot, so somebody could write it down — and 267
 * of the 281 rest on exactly one guide having done so, which the rows say.
 */

const PATH = "/coches-raros";

export async function generateMetadata(): Promise<Metadata> {
  const totals = vehicleTotals(getVehicles());

  return buildPageMetadata({
    title: `Coches raros de GTA 6: los ${totals.standout} standout y dónde están`,
    description:
      `Todos los standout únicos de GTA 6, agrupados por zona, con el modelo base de cada uno. ` +
      `No cuentan para el 100%: aquí está qué es cada uno y quién lo reportó.`,
    path: PATH,
    indexable: totals.standout > 0,
  });
}

export default async function StandoutVehiclesPage() {
  const data = getVehicles();
  const manifest = getManifest();
  const totals = vehicleTotals(data);
  const areas = byArea(data.standout);
  const disputed = disputedStandouts(data);

  /*
   * Base model links are resolved here, where the base list is, rather than
   * in the checklist. The old row linked to an anchor on the tab page; now
   * that every base model has its own page, it links there instead.
   */
  const baseHrefs: Record<string, string> = {};
  for (const vehicle of data.base) {
    baseHrefs[vehicle.slug] = vehicleHref(vehicle);
  }

  const faq = [
    {
      q: "¿Los vehículos standout cuentan para el 100% en GTA 6?",
      a:
        `No. El requisito cuenta modelos base: pide 200 de los ${totals.base} modelos base. Los ${totals.standout} ` +
        `standout se siguen en su propia pestaña. Vale la pena encontrar uno porque es un coche ` +
        `único, no porque mueva el contador.`,
    },
    {
      q: "¿Cuántos vehículos standout hay?",
      a:
        `${totals.standout}, cada uno con su nombre y su sitio. Una guía contaba 280; nosotros ` +
        `listamos ${totals.standout} por su nombre con las fuentes de cada uno, y esa diferencia de uno no se ` +
        `ha resuelto en el juego.`,
    },
    {
      q: "¿Por qué un standout no dice de qué modelo base es?",
      a:
        `${totals.unlinkedStandouts} están hechos sobre un modelo que viene en dos variantes de ` +
        `año, y ninguna guía dice cuál. En vez de elegir una, esos dicen cuáles son las opciones.`,
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href={PATHS.vehicles} className="hover:text-ink">
          {ui.nav.links.vehicles}
        </Link>{" "}
        / <span className="text-ink">Standout únicos</span>
      </nav>

      <h1 className="mt-2 text-page-title">
        Coches raros de GTA 6: los standout
      </h1>
      <p className="mt-2 text-sm text-muted">
        Los {totals.standout} ejemplares únicos, agrupados por dónde están. Ninguno
        cuenta para el 100%: tienen su propia pestaña en el menú de{" "}
        {termWithGloss("progress")}.
      </p>

      <div className="mt-5 rounded-card border border-line bg-surface-2 p-4 text-sm">
        <h2 className="font-semibold text-ink">
          Qué respaldo tienen estas ubicaciones
        </h2>
        <p className="mt-1 text-muted">
          A diferencia de los modelos base, todos los standout tienen un sitio
          reportado: un ejemplar único está aparcado en un lugar fijo, así que
          alguien pudo anotarlo. Pero 267 de los {totals.standout} se apoyan en
          que lo hiciera una sola guía. Cada fila dice cuál, y en{" "}
          {disputed.length} hay guías que se contradicen del todo.
        </p>
      </div>

      {disputed.length > 0 ? (
        <section className="mt-6 rounded-card border border-accent/40 bg-surface-2 p-4 text-sm">
          <h2 className="font-semibold text-ink">{agreementLabel("conflict")}</h2>
          <ul className="mt-2 space-y-2">
            {disputed.map((entry) => (
              <li key={entry.slug}>
                <span className="font-medium text-ink">{entry.name}</span>
                {entry.note ? (
                  <span className="block text-muted">{entry.note}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <StandoutChecklist
        areas={areas}
        baseHrefs={baseHrefs}
        total={totals.standout}
      />

      <Faq path={PATH} entries={faq} heading="Preguntas sobre los coches raros" />

      <LastVerified updatedAt={manifest.updatedAt} />

      {/*
        281 entries, each pointing at its own page.

        This is the biggest of these lists and the one that most needed the
        URLs: every standout has a page, 267 of them rest on a single guide,
        and the audit of the built HTML found eight of them with exactly one
        inbound link — this listing. A list of 281 names told a crawler
        nothing about that structure.
      */}
      <JsonLd
        data={pageGraphJsonLd(
          [
            { name: ui.nav.links.vehicles, path: PATHS.vehicles },
            { name: ui.nav.links.rareCars, path: PATH },
          ],
          {
            dateModified: manifest.updatedAt,
            mainEntity: [
              itemListNode(
                listId(PATH),
                `Los ${totals.standout} coches standout de GTA 6`,
                data.standout.map((entry) => ({
                  name: entry.name,
                  url: standoutHref(entry),
                })),
              ),
            ],
          },
        )}
      />
    </Container>
  );
}
