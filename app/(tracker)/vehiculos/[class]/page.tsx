import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { agreementLabel } from "@/lib/agreement";
import { LastVerified } from "@/components/InfoSections";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { VehicleTable } from "@/components/VehicleTable";
import { getManifest, getVehicles } from "@/lib/content";
import {
  byGameClass,
  classEvidence,
  standoutsInClass,
  vehiclesInClass,
} from "@/lib/vehicles";
import {
  buildPageMetadata,
  nameListJsonLd,
} from "@/lib/seo";
import { PATHS, vehicleClassPath } from "@/lib/paths";
import { fill, termWithGloss, ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

/**
 * One page per Progress tab: Cars, Bikes, Watercraft, Aircraft, Service.
 *
 * The standout one-offs have their own page rather than being mixed in here,
 * because they do not count toward 100% and putting them in the same list is
 * exactly how other sites end up quoting vehicle totals between 130 and 558.
 */

type RouteParams = { class: string };

export function generateStaticParams(): RouteParams[] {
  return getVehicles().classes.map((entry) => ({ class: entry.slug }));
}

/**
 * Only the real class slugs resolve; anything else is a 404 rather than a
 * rendered page. The 281 standout one-offs used to be a static route sharing
 * this segment, which is why this guard was first written; they now live at
 * /coches-raros, so this only has to keep typos out.
 */
export const dynamicParams = false;

function titleFor(name: string, total: number): string {
  return `${name} de GTA 6: los ${total} y dónde aparecen`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { class: slug } = await params;
  const data = getVehicles();
  const entry = data.classes.find((each) => each.slug === slug);

  if (!entry) return { title: ui.notFound.title, robots: { index: false } };

  const evidence = classEvidence(vehiclesInClass(data, slug));

  return buildPageMetadata({
    title: titleFor(entry.name, entry.total),
    description:
      `Cada uno de los ${entry.total} ${entry.name.toLowerCase()} de GTA 6, por nombre y fabricante. ` +
      `${evidence.located} tienen una aparición publicada; los demás lo dicen en vez de adivinarla.`,
    path: vehicleClassPath(slug),
    indexable: entry.total > 0,
  });
}

export default async function VehicleClassPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { class: slug } = await params;
  const data = getVehicles();
  const entry = data.classes.find((each) => each.slug === slug);

  if (!entry) notFound();

  const manifest = getManifest();
  const vehicles = vehiclesInClass(data, slug);
  const evidence = classEvidence(vehicles);
  const groups = byGameClass(vehicles);
  const standouts = standoutsInClass(data, slug);
  const others = data.classes.filter((each) => each.slug !== slug);

  const lower = entry.name.toLowerCase();

  const faq = [
    {
      q: `¿Cuántos ${lower} hay en GTA 6?`,
      a:
        `${entry.total} modelos base, repartidos en ${groups.length} tipos: ` +
        `${groups
          .slice(0, 4)
          .map((group) => `${group.entries.length} ${group.name.toLowerCase()}`)
          .join(", ")}` +
        `${groups.length > 4 ? ", y más" : ""}. Todos cuentan para el requisito de vehículos.`,
    },
    {
      q: `¿Dónde aparecen los ${lower}?`,
      a:
        evidence.located === 0
          ? `Todavía ninguna guía ha publicado una aparición de ninguno, así que esta página te da ` +
            `los nombres y lo dice en vez de inventarse sitios.`
          : `${evidence.located} de los ${entry.total} tienen una aparición publicada, y está en ` +
            `su fila. Los otros ${entry.total - evidence.located} no: casi todos salen en el ` +
            `tráfico normal, así que no hay un único sitio al que mandarte.`,
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href={PATHS.vehicles} className="hover:text-ink">
          {ui.nav.links.vehicles}
        </Link>{" "}
        / <span className="text-ink">{entry.name}</span>
      </nav>

      <h1 className="mt-2 text-page-title">
        {entry.name} de GTA 6
      </h1>
      <p className="mt-2 text-sm text-muted">
        Los {entry.total} modelos base de la pestaña {entry.name}, repartidos en{" "}
        {groups.length} tipos. {evidence.located} tienen una aparición
        publicada.
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Vehículos" value={String(entry.total)} />
        <Stat label="Tipos" value={String(groups.length)} />
        <Stat
          label={agreementLabel("three-plus")}
          value={String(evidence.nameAgreement["three-plus"])}
        />
        <Stat
          label="Aparición publicada"
          value={String(evidence.located)}
          note={`${entry.total - evidence.located} sin ella`}
        />
      </dl>

      {evidence.nameAgreement.one > 0 ? (
        <div className="mt-4 rounded-card border border-line bg-surface-2 p-4 text-sm">
          <h2 className="font-semibold text-ink">
            {evidence.nameAgreement.one} de estos nombres se apoyan en una sola guía
          </h2>
          <p className="mt-1 text-muted">
            Esa guía lee el nombre del propio menú de{" "}
            {termWithGloss("progress")} del juego, así que lo más probable es
            que esté bien, pero nadie ha comprobado cómo se escribe contra una
            segunda lista. Esas filas llevan la etiqueta
            &laquo;{agreementLabel("one")}&raquo;, y el filtro de encima de la
            lista te enseña solo esas.
          </p>
        </div>
      ) : null}

      <VehicleTable
        vehicles={vehicles}
        guides={data.guides}
        heading={`Los ${entry.total} ${lower}`}
      />

      <section className="mt-10">
        <h2 className="text-section">
          Cómo se reparten los {entry.total}
        </h2>
        <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-surface text-sm">
          {groups.map((group) => (
            <li
              key={group.name}
              className="flex items-baseline justify-between gap-3 px-3 py-2"
            >
              <span className="text-ink">{group.name}</span>
              <span className="tabular-nums text-muted">
                {group.entries.length}
              </span>
            </li>
          ))}
          <li className="flex items-baseline justify-between gap-3 bg-surface-2 px-3 py-2 font-medium text-ink">
            <span>Suman</span>
            <span className="tabular-nums">{entry.total}</span>
          </li>
        </ul>
      </section>

      {standouts.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-section">
            Y además {standouts.length} {lower} standout
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Ejemplares únicos hechos sobre estos modelos, cada uno aparcado en
            un sitio concreto. No cuentan para el requisito del 100%, y por eso
            no están en la lista de arriba.
          </p>
          <p className="mt-2">
            <Link
              href={PATHS.rareCars}
              className="font-medium text-accent hover:underline"
            >
              Ver los standout únicos →
            </Link>
          </p>
        </section>
      ) : null}

      <Faq path={vehicleClassPath(slug)} entries={faq} heading={fill(ui.common.questionsAbout, { name: entry.name })} />

      <SubmitEvidence
        entityId={`vehicle-class-${slug}`}
        entityName={`la lista de ${lower}`}
        path={vehicleClassPath(slug)}
        contentVersion={manifest.contentVersion}
      />

      <section className="mt-10">
        <h2 className="text-section">Otras pestañas</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {others.map((other) => (
            <li key={other.slug}>
              <Link
                href={vehicleClassPath(other.slug)}
                className="inline-flex rounded-full border border-line bg-surface/60 px-3.5 py-1.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
              >
                {other.name}{" "}
                <span className="ml-1 tabular-nums opacity-70">
                  {other.total}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={nameListJsonLd(
          titleFor(entry.name, entry.total),
          `/vehiculos/${slug}`,
          vehicles.map((vehicle) => vehicle.name),
        )}
      />
      <JsonLd
        data={pageGraphJsonLd([
          { name: "Vehicles", path: "/vehiculos" },
          { name: entry.name, path: vehicleClassPath(slug) },
        ])}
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
