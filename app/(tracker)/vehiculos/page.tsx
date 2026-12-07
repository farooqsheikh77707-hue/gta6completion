import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { VehicleProgressPanel } from "@/components/VehicleProgressPanel";
import {
  getManifest,
  getRequirementGroups,
  getVehicles,
} from "@/lib/content";
import { cataloguePath, PATHS, vehicleClassPath } from "@/lib/paths";
import { findRequirement, requirementSlug } from "@/lib/requirements";
import { term, termWithGloss, ui } from "@/lib/ui";
import { VEHICLE_REQUIREMENT_ID } from "@/lib/vehicle-progress";
import {
  disputedStandouts,
  editions,
  requestLists,
  singleSourcedNames,
  vehicleTotals,
} from "@/lib/vehicles";
import {
  buildPageMetadata,
  formatDate,
  nameListJsonLd,
} from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";

/**
 * The vehicle database the catalogue page could only promise.
 *
 * /catalogue/vehicles answers "how many are there and how many must I scan",
 * which is the 100% question. This answers "which ones, and where", which is
 * the question somebody types a vehicle name into a search box to ask. The
 * two link to each other and neither repeats the other's job.
 */

const PATH = PATHS.vehicles;

function title(base: number, standout: number): string {
  return `Los ${base + standout} vehículos de GTA 6: lista completa y dónde aparecen`;
}

export async function generateMetadata(): Promise<Metadata> {
  const totals = vehicleTotals(getVehicles());

  return buildPageMetadata({
    title: title(totals.base, totals.standout),
    description:
      `Todos los vehículos de GTA 6 por su nombre: los ${totals.base} modelos base que cuentan ` +
      `para el 100% y los ${totals.standout} standout únicos que no. Cada uno dice cuántas guías ` +
      `lo nombran, y dónde aparece cuando alguien lo ha reportado.`,
    path: PATH,
    indexable: totals.base > 0,
  });
}

export default async function VehiclesHubPage() {
  const data = getVehicles();
  const manifest = getManifest();
  const totals = vehicleTotals(data);
  const requests = requestLists(data);
  const packs = editions(data);
  const disputed = disputedStandouts(data);
  const thinNames = singleSourcedNames(data);

  /*
   * The target comes from the requirement, not from a number typed in here.
   * If the 200 is ever corrected in the data, the checklist follows it
   * instead of quietly disagreeing with the 100% page. The fallback is never
   * reached in practice and a test holds it that way.
   */
  const vehicleRequirement = findRequirement(
    getRequirementGroups(),
    requirementSlug(VEHICLE_REQUIREMENT_ID),
  );
  const required = vehicleRequirement?.requirement.required ?? 200;

  const faq = [
    {
      q: "¿Cuántos vehículos hay en GTA 6?",
      a:
        `${totals.base} modelos base, que son los que cuenta la lista del 100%, más ` +
        `${totals.standout} standout únicos que no cuentan para ella. Otras webs dan totales de ` +
        `130 a 558 porque mezclan los dos grupos. Nosotros los mantenemos separados, igual que ` +
        `el menú de ${term("progress")} del propio juego.`,
    },
    {
      q: "¿Tengo que escanear todos los vehículos para el 100%?",
      a:
        `No. El requisito pide 200 de los ${totals.base} modelos base, así que hay ${totals.base - 200} ` +
        `que no tienes que tocar nunca. Y ninguno de los standout únicos cuenta para él.`,
    },
    {
      q: "¿Dónde aparece cada vehículo?",
      a:
        `${totals.located} de los ${totals.base} modelos base tienen una aparición que alguien ha ` +
        `publicado. Los otros ${totals.unlocated} no, y esos los dejamos vacíos en vez de ` +
        `adivinarlos: casi todos son tráfico normal que sale por todas partes, así que darte el ` +
        `nombre de una calle sería peor que no decir nada.`,
    },
    {
      q: "¿Qué es un vehículo standout?",
      a:
        "Un único ejemplar con una pintura o unas modificaciones propias, aparcado en un sitio " +
        "concreto en vez de circulando por ahí. Vale la pena encontrarlos y se siguen por " +
        "separado, porque escanear uno no mueve el contador del 100%.",
    },
  ];

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        Todos los vehículos de GTA 6, por su nombre
      </h1>
      <p className="mt-2 text-sm text-muted">
        Los {totals.base} modelos base que cuenta la lista del 100%, y los{" "}
        {totals.standout} standout únicos que no. Cada uno dice cuántas guías
        lo nombran, y dónde aparece cuando alguien lo ha reportado.
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label="Modelos base"
          value={String(totals.base)}
          note="cuentan para el 100%"
        />
        <Stat
          label="Standout únicos"
          value={String(totals.standout)}
          note="no cuentan"
        />
        <Stat
          label="Con aparición"
          value={String(totals.located)}
          note={`${totals.unlocated} no tienen ninguna publicada`}
        />
        <Stat label="Guías acreditadas" value={String(totals.guides)} />
      </dl>

      <VehicleProgressPanel
        baseSlugs={data.base.map((vehicle) => vehicle.slug)}
        standoutSlugs={data.standout.map((entry) => entry.slug)}
        required={required}
      />

      {/*
        The honest headline, before any of the data is used. A database that
        is 22% located should say so at the top rather than let a reader
        discover it one empty row at a time.
      */}
      <div className="mt-4 rounded-card border border-line bg-surface-2 p-4 text-sm">
        <h2 className="font-semibold text-ink">Lo que esta lista no tiene</h2>
        <p className="mt-1 text-muted">
          {totals.unlocated} de los {totals.base} modelos base no tienen ninguna
          aparición publicada. Casi todos son tráfico normal que sale por toda
          Leonida, así que no hay un único sitio al que mandarte, y el nombre de
          una calle inventada por nosotros te costaría un viaje. Esas filas lo
          dicen. Los {totals.standout} standout son distintos: todos tienen una
          ubicación reportada, porque un ejemplar único está siempre en el mismo
          sitio.
        </p>
      </div>

      <section className="mt-8">
        <h2 className="text-section">
          Explora por pestaña de {term("progress")}
        </h2>
        <p className="mt-1 text-sm text-muted">
          Las mismas cinco pestañas que usa el menú de{" "}
          {termWithGloss("progress")} del propio juego, así que las cuentas
          cuadran con lo que ves jugando.
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {data.classes.map((entry) => {
            const located = data.base.filter(
              (vehicle) => vehicle.tab === entry.slug && vehicle.whereFound !== null,
            ).length;

            return (
              <li key={entry.slug}>
                <Link
                  href={vehicleClassPath(entry.slug)}
                  className="block h-full rounded-card border border-line bg-surface p-4 transition-colors hover:border-accent"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-ink">{entry.name}</span>
                    <span className="text-sm tabular-nums text-muted">
                      {entry.total}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-muted">
                    {located} con aparición reportada
                  </span>
                </Link>
              </li>
            );
          })}
          <li>
            <Link
              href={PATHS.rareCars}
              className="block h-full rounded-card border border-accent/40 bg-surface-2 p-4 transition-colors hover:border-accent"
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-medium text-ink">Standout únicos</span>
                <span className="text-sm tabular-nums text-muted">
                  {totals.standout}
                </span>
              </span>
              <span className="mt-1 block text-xs text-muted">
                Todos tienen ubicación · ninguno cuenta para el 100%
              </span>
            </Link>
          </li>
        </ul>
      </section>

      {requests.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-section">
            Coches que alguien te pide
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Randy y Moses te piden vehículos concretos durante la historia.
            Cuando solo una guía mete un coche en una lista, lo marcamos en vez
            de mezclarlo con el resto.
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {requests.map((list) => (
              <li
                key={list.name}
                className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-card border border-line bg-surface px-3 py-2"
              >
                <span className="text-ink">{list.name}</span>
                <span className="text-xs text-muted tabular-nums">
                  {list.total} vehículos
                  {list.soleSource > 0
                    ? ` · ${list.soleSource} los nombra una sola guía`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {packs.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-section">
            No vienen con el juego base
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Estos vienen con una edición o una suscripción. Conviene saberlo
            antes de ir a buscar uno que no puedes conseguir.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm">
            {packs.map((pack) => (
              <li
                key={pack.name}
                className="rounded-card border border-line px-3 py-1.5 text-muted"
              >
                {pack.name}{" "}
                <span className="tabular-nums text-ink">{pack.total}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-10">
        <h2 className="text-section">
          De lo que menos seguros estamos
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          A {thinNames.length} vehículos los nombra una sola guía, que es donde
          se escondería una falta de ortografía.{" "}
          {disputed.length === 1
            ? "En 1 standout hay guías que se contradicen sobre dónde encontrarlo"
            : `En ${disputed.length} standout hay guías que se contradicen sobre dónde encontrarlos`}
          . Las dos cosas están puestas en sus propias páginas en vez de
          taparse sin más.
        </p>
        {disputed.length > 0 ? (
          <ul className="mt-3 space-y-1 text-sm">
            {disputed.map((entry) => (
              <li key={entry.slug}>
                <Link
                  href={`${PATHS.rareCars}#${entry.slug}`}
                  className="text-accent hover:underline"
                >
                  {entry.name}
                </Link>
                {entry.note ? (
                  <span className="text-muted"> — {entry.note}</span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="mt-10">
        <h2 className="text-section">De dónde salen estos datos</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">{data.provenance}</p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Las {data.guides.length} publicaciones que acreditamos en estas páginas:{" "}
          {data.guides.map((guide) => guide.label).join(", ")}.
        </p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Reconstruido el {formatDate(data.builtAt)}. Para ver cuántos vehículos
          pide de verdad el requisito del 100%,{" "}
          <Link
            href={cataloguePath("vehicles")}
            className="text-accent hover:underline"
          >
            mira la página de cuentas
          </Link>
          .
        </p>
      </section>

      <Faq path={PATH} entries={faq} heading="Preguntas frecuentes sobre los vehículos de GTA 6" />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={nameListJsonLd(
          title(totals.base, totals.standout),
          PATH,
          data.classes.map((entry) => entry.name),
        )}
      />
      <JsonLd
        data={pageGraphJsonLd([{ name: ui.nav.links.vehicles, path: PATH }])}
      />
    </Container>
  );
}

function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="rounded-card border border-line bg-surface p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 figure text-xl font-medium text-ink">
        {value}
      </dd>
      {note ? <dd className="mt-0.5 text-[11px] text-muted">{note}</dd> : null}
    </div>
  );
}
