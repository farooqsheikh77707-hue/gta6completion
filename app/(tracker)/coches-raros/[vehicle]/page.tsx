import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LastVerified } from "@/components/InfoSections";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { VehicleScanButton } from "@/components/VehicleScanButton";
import { agreementBlurb, agreementLabel } from "@/lib/agreement";
import { getManifest, getVehicles } from "@/lib/content";
import { mapAreaHref, resolveMapArea } from "@/lib/map-areas";
import {
  relatedStandouts,
  standoutHref,
  standoutIsIndexable,
  vehicleHref,
} from "@/lib/vehicles";
import {
  buildPageMetadata,
  vehicleCardImage,
} from "@/lib/seo";
import { availabilityLabel, fill, ui } from "@/lib/ui";
import { formatCount } from "@/lib/locale";
import { PATHS } from "@/lib/paths";
import { term } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

/**
 * One page per standout one-off.
 *
 * These are the better half of the long tail. Every one has a fixed spot
 * somebody has written down, which is exactly what a search like "gta 6
 * gold rush tempesta location" wants — and unlike the base models, there is
 * no honest-absence case to handle: all 281 have a location or at least an
 * area.
 *
 * What they do have is thin sourcing: 267 of the 281 rest on a single guide.
 * The page says so on the record rather than in a footnote, because a reader
 * about to drive across the map should know whether one person or three
 * wrote this down.
 */

type RouteParams = { vehicle: string };

export function generateStaticParams(): RouteParams[] {
  return getVehicles().standout.map((entry) => ({ vehicle: entry.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { vehicle: slug } = await params;
  const data = getVehicles();
  const entry = data.standout.find((each) => each.slug === slug);

  if (!entry) return { title: ui.notFound.title, robots: { index: false } };

  const where = entry.location ?? entry.area ?? "un sitio fijo";

  return buildPageMetadata({
    /*
     * "dónde está" rather than "dónde encontrar": the longer phrasing ran
     * past the 65-character budget on "Wyman's '67 Dominator Buggy". It also
     * reads better — a one-off sits in one fixed place, so "where it is" is
     * the honest verb where the base models get "dónde aparece". "Coche raro"
     * replaced the English "standout", which no Spanish reader searches for.
     */
    title: `${entry.name} en GTA 6: dónde está este coche raro`,
    description:
      `Dónde está el ${entry.name} en GTA 6: ${where}` +
      (entry.area && entry.location ? `, ${entry.area}` : "") +
      `. Es un ejemplar único${entry.baseModel ? ` hecho sobre el ${entry.baseModel}` : ""}, ` +
      `y no cuenta para el 100%.`,
    path: standoutHref(entry),
    // Indexed once it says where the car is. See standoutIsIndexable.
    indexable: standoutIsIndexable(entry).indexable,
    image: vehicleCardImage("standout", entry.slug, entry.name),
  });
}

export default async function StandoutPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { vehicle: slug } = await params;
  const data = getVehicles();
  const entry = data.standout.find((each) => each.slug === slug);

  if (!entry) notFound();

  const manifest = getManifest();
  const guidesById = new Map(data.guides.map((guide) => [guide.id, guide]));
  const base = entry.baseSlug
    ? data.base.find((vehicle) => vehicle.slug === entry.baseSlug)
    : undefined;
  const related = relatedStandouts(data, entry);
  const tab = data.classes.find((each) => each.slug === entry.tab);
  const mapArea = resolveMapArea(entry.area);

  const faq = [
    {
      q: `¿Dónde está el ${entry.name} en GTA 6?`,
      a:
        entry.location !== null
          ? `${entry.location}${entry.area ? `, en ${entry.area}` : ""}. ` +
            (entry.locationAgreement === "one"
              ? "Solo una guía ha publicado este sitio, así que tómalo como una pista."
              : entry.locationAgreement === "conflict"
                ? "Las guías no coinciden en dónde está: arriba están todos los sitios reportados."
                : "Más de una guía reporta el mismo sitio.")
          : `Está en ${entry.area ?? "el mundo"}, pero ninguna guía ha publicado el sitio exacto.`,
    },
    {
      q: `¿El ${entry.name} cuenta para el 100%?`,
      a:
        "No. Los standout únicos se siguen en su propia pestaña. Para el " +
        "requisito de vehículos solo cuentan los modelos base, y pide 200.",
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href={PATHS.vehicles} className="hover:text-ink">
          {ui.nav.links.vehicles}
        </Link>{" "}
        /{" "}
        <Link href={PATHS.rareCars} className="hover:text-ink">
          {ui.nav.links.rareCars}
        </Link>{" "}
        / <span className="text-ink">{entry.name}</span>
      </nav>

      <h1 className="mt-2 text-page-title">
        {entry.name} en GTA 6
      </h1>
      <p className="mt-2 text-sm text-muted">
        Un standout único
        {entry.manufacturer ? ` de ${entry.manufacturer}` : ""}
        {entry.gameClass ? `, clasificado en ${entry.gameClass}` : ""}. No
        cuenta para el requisito de vehículos del 100%.
      </p>

      <section className="mt-6 rounded-card border border-line bg-surface p-4">
        <h2 className="text-base font-semibold text-ink">Dónde encontrarlo</h2>

        {entry.area ? (
          <p className="mt-2 text-sm text-ink">
            {entry.area}
            {/* "Ambrosia" means nothing to somebody who has not played forty
                hours, so where the name resolves to a region the map has a
                rectangle for, it becomes a place you can look at. Where it
                does not resolve, it stays plain text rather than guessing. */}
            {mapArea?.region ? (
              <>
                {" — "}
                <Link
                  href={mapAreaHref(mapArea.region)}
                  className="text-accent hover:underline"
                >
                  {/* Naming the region twice reads as a stutter when the
                      area already is the region, which it is for 14 of the
                      30 that resolve. */}
                  {mapArea.region === entry.area
                    ? "verlo en el mapa"
                    : `ver ${mapArea.region} en el mapa`}
                </Link>
                {mapArea.landmarks !== null ? (
                  <span className="text-muted">
                    {" "}
                    ({formatCount(mapArea.landmarks)} sitios marcados)
                  </span>
                ) : null}
              </>
            ) : null}
          </p>
        ) : null}

        <p className="mt-1 text-sm text-ink">
          {entry.location ??
            "Sitio exacto sin reportar: solo se conoce la zona."}
        </p>

        {entry.access ? (
          <p className="mt-2 text-sm text-accent">
            <span className="font-semibold">Vas a necesitar: </span>
            {entry.access}
          </p>
        ) : null}

        {entry.locationAgreement ? (
          <p className="mt-2 text-xs text-muted">
            {agreementBlurb(entry.locationAgreement)}{" "}
            {entry.locationGuides.length > 0
              ? `Lo reportan ${entry.locationGuides
                  .map((id) => guidesById.get(id)?.label ?? id)
                  .join(", ")}.`
              : ""}
          </p>
        ) : null}

        {entry.note ? (
          <p className="mt-2 text-xs text-muted">
            <span className="font-semibold text-ink">{ui.vehicles.note} </span>
            {entry.note}
          </p>
        ) : null}

        <p className="mt-3 text-xs">
          <span className="inline-flex rounded border border-line px-1.5 py-0.5 text-muted">
            {entry.locationAgreement
              ? agreementLabel(entry.locationAgreement)
              : ui.agreement.notReported}
          </span>
        </p>
      </section>

      <VehicleScanButton
        kind="standout"
        slug={entry.slug}
        name={entry.name}
        tabSlug={entry.tab}
        tabName={tab?.name ?? term("vehicles").toLowerCase()}
      />

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Fact label="Pestaña" value={tab?.name ?? entry.tab} />
        <Fact label="Tipo" value={entry.gameClass ?? ui.common.unknown} />
        <Fact
          label="Fabricante"
          value={entry.manufacturer ?? ui.vehicles.notBranded}
        />
        <Fact
          label="Cómo se consigue"
          value={availabilityLabel(entry.availability)}
        />
      </dl>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold text-ink">Sobre qué está hecho</h2>
        {base ? (
          <p className="mt-2 text-muted">
            Una versión única del{" "}
            <Link
              href={vehicleHref(base)}
              className="font-medium text-accent hover:underline"
            >
              {base.name}
            </Link>
            . Ese modelo base es el que cuenta para el 100%; escanear esta
            versión no.
          </p>
        ) : (
          <p className="mt-2 text-muted">
            Las guías no dicen sobre qué variante de año del{" "}
            {entry.manufacturer ?? "modelo base"} está hecho
            {entry.note ? "" : ", así que no hemos elegido una"}.
            {entry.note ? ` ${entry.note}` : ""}
          </p>
        )}
      </section>

      <Faq path={standoutHref(entry)} entries={faq} heading={fill(ui.common.questionsAbout, { name: entry.name })} />

      <SubmitEvidence
        entityId={`standout-${entry.slug}`}
        entityName={entry.name}
        path={standoutHref(entry)}
        contentVersion={manifest.contentVersion}
      />

      {related.length > 0 ? (
        <section className="mt-10">
          {/* Only claim "also around here" when every one of them is. The
              list falls back to same base model and same kind, and those can
              sit on the other side of the map. */}
          <h2 className="text-section">
            {entry.area !== null &&
            related.every((other) => other.area === entry.area)
              ? `También por ${entry.area}`
              : "Más standout únicos"}
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {related.map((other) => (
              <li
                key={other.slug}
                className="rounded-card border border-line bg-surface p-3"
              >
                <Link
                  href={standoutHref(other)}
                  className="font-medium text-accent hover:underline"
                >
                  {other.name}
                </Link>
                <p className="mt-0.5 text-muted">
                  {other.location ?? other.area ?? ui.agreement.notReported}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            <Link
              href={PATHS.rareCars}
              className="font-medium text-accent hover:underline"
            >
              Los {data.standout.length} standout únicos →
            </Link>
          </p>
        </section>
      ) : null}

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: ui.nav.links.vehicles, path: PATHS.vehicles },
          { name: ui.nav.links.rareCars, path: PATHS.rareCars },
          { name: entry.name, path: standoutHref(entry) },
        ])}
      />
    </Container>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border border-line bg-surface p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-ink">{value}</dd>
    </div>
  );
}
