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
import {
  siblingVehicles,
  standoutHref,
  standoutsOf,
  vehicleHref,
  vehicleIsIndexable,
} from "@/lib/vehicles";
import {
  buildPageMetadata,
  formatDate,
  vehicleCardImage,
} from "@/lib/seo";
import type { BaseVehicle, VehiclesData } from "@/lib/types";
import { PATHS, vehicleClassPath } from "@/lib/paths";
import { availabilityLabel, fill, ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

/**
 * One page per base model — the long tail.
 *
 * Somebody searching "gta 6 pegassi infernus location" wants a page about
 * that car, not a row in a list of 157. All 277 get one; only the 147 with
 * something real to say are offered to search. The other 130 exist, answer
 * honestly, and carry noindex until a spawn is reported — see
 * `vehicleIsIndexable`.
 *
 * The page is built to be worth landing on even when the answer is "nobody
 * knows where this spawns": it still says what the thing is, which tab it
 * counts in, who named it, whether an edition gates it, and which one-offs
 * are built on it.
 */

type RouteParams = { class: string; vehicle: string };

export function generateStaticParams(): RouteParams[] {
  return getVehicles().base.map((vehicle) => ({
    class: vehicle.tab,
    vehicle: vehicle.slug,
  }));
}

export const dynamicParams = false;

function find(
  data: VehiclesData,
  classSlug: string,
  slug: string,
): BaseVehicle | undefined {
  return data.base.find(
    (vehicle) => vehicle.slug === slug && vehicle.tab === classSlug,
  );
}

/**
 * The title promises only what the page has. 215 of these have no spawn, and
 * a title reading "dónde aparece" on a page that cannot say where would be the
 * kind of result that gets clicked once and never again.
 *
 * "dónde aparece" rather than "dónde encontrarlo": the second needs a gender
 * for the vehicle, and across 277 names some are coches and some are motos.
 * The impersonal form sidesteps a choice the data cannot make.
 */
function titleFor(vehicle: BaseVehicle): string {
  /*
   * The second one is budgeted, not just worded.
   *
   * "clase, fabricante y estado del 100%" is the natural translation of the
   * English "Class, Maker & 100% Status" and it ran to 76 characters on the
   * longest vehicle name — 55 of the 277 pages went over the 65-character
   * title budget, which `npm run audit:html` flagged as warnings the English
   * never produced. Spanish is simply longer here, so the phrase is clipped
   * to "y 100%": that lands at exactly 65 on "Declasse Vigero ZX
   * Convertible", the longest name in the data, and keeps all three facts.
   *
   * It fits with nothing to spare. A longer name than that one will push it
   * over, and the audit will say so — which is the check doing its job
   * rather than a reason to pad the budget now.
   */
  return vehicle.whereFound !== null
    ? `${vehicle.name} de GTA 6: dónde aparece`
    : `${vehicle.name} de GTA 6: clase, fabricante y 100%`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { class: classSlug, vehicle: slug } = await params;
  const data = getVehicles();
  const vehicle = find(data, classSlug, slug);

  if (!vehicle) return { title: ui.notFound.title, robots: { index: false } };

  const standouts = standoutsOf(data, vehicle.slug);

  return buildPageMetadata({
    title: titleFor(vehicle),
    description:
      vehicle.whereFound !== null
        ? `Dónde aparece el ${vehicle.name} en GTA 6: ${vehicle.whereFound}. ` +
          `Está en ${vehicle.gameClass}, y cuenta para el requisito de vehículos del 100%.`
        : `El ${vehicle.name} de GTA 6 está en ${vehicle.gameClass}, y cuenta para el requisito ` +
          `de vehículos del 100%. Ninguna guía ha publicado dónde aparece` +
          (standouts.length > 0
            ? `, pero hay ${standouts.length} ${standouts.length === 1 ? "ejemplar único hecho" : "ejemplares únicos hechos"} sobre él.`
            : `, y no lo adivinamos.`),
    path: vehicleHref(vehicle),
    indexable: vehicleIsIndexable(data, vehicle).indexable,
    // Its own share card rather than the site's. Sharing two different cars
    // produced the same picture before this.
    image: vehicleCardImage("base", vehicle.slug, vehicle.name),
  });
}

export default async function VehiclePage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { class: classSlug, vehicle: slug } = await params;
  const data = getVehicles();
  const vehicle = find(data, classSlug, slug);

  if (!vehicle) notFound();

  const manifest = getManifest();
  const guidesById = new Map(data.guides.map((guide) => [guide.id, guide]));
  const tab = data.classes.find((entry) => entry.slug === vehicle.tab);
  const standouts = standoutsOf(data, vehicle.slug);
  const siblings = siblingVehicles(data, vehicle);
  const indexable = vehicleIsIndexable(data, vehicle).indexable;

  const faq = [
    {
      q: `¿Dónde aparece el ${vehicle.name} en GTA 6?`,
      a:
        vehicle.whereFound !== null
          ? `${vehicle.whereFound}. Lo reporta${vehicle.whereGuides.length === 1 ? " una guía" : `n ${vehicle.whereGuides.length} guías`}, ` +
            `así que tómalo como ${vehicle.whereAgreement === "one" ? "una pista y no como algo seguro" : "algo bien respaldado"}.`
          : `Nadie ha publicado dónde aparece. Casi todos los vehículos sin aparición publicada son ` +
            `tráfico normal que sale por toda Leonida, así que no hay un único sitio al que mandarte, ` +
            `y el nombre de una calle inventado te costaría un viaje para nada.`,
    },
    {
      q: `¿El ${vehicle.name} cuenta para el 100%?`,
      a:
        `Sí. Es uno de los 277 modelos base, y el requisito te pide escanear 200. ` +
        `Puedes saltarte 77, así que ningún vehículo concreto es obligatorio.`,
    },
  ];

  if (standouts.length > 0) {
    faq.push({
      q: `¿Hay versiones especiales del ${vehicle.name}?`,
      a:
        `${standouts.length}. Los ejemplares standout son versiones con una pintura o unas ` +
        `modificaciones únicas, aparcadas en sitios fijos. Merece la pena buscarlos, pero ` +
        `escanear uno no mueve el contador del 100%: solo lo mueve el modelo base.`,
    });
  }

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href={PATHS.vehicles} className="hover:text-ink">
          {ui.nav.links.vehicles}
        </Link>{" "}
        /{" "}
        <Link
          href={vehicleClassPath(vehicle.tab)}
          className="hover:text-ink"
        >
          {tab?.name ?? vehicle.tab}
        </Link>{" "}
        / <span className="text-ink">{vehicle.name}</span>
      </nav>

      <h1 className="mt-2 text-page-title">
        {vehicle.name} de GTA 6
      </h1>
      <p className="mt-2 text-sm text-muted">
        {vehicle.gameClass}
        {vehicle.manufacturer ? ` · lo fabrica ${vehicle.manufacturer}` : ""}
        {vehicle.modelYear ? ` · modelo del ${vehicle.modelYear}` : ""}. Uno de
        los {tab?.total ?? "?"} de la pestaña {tab?.name ?? "de vehículos"}, y
        uno de los 277 modelos base que cuentan para el 100%.
      </p>

      {/*
        The spawn, or the honest absence of one, is the whole reason somebody
        opened this page. It goes first and says which of the two it is in
        plain words.
      */}
      <section className="mt-6 rounded-card border border-line bg-surface p-4">
        <h2 className="text-base font-semibold text-ink">Dónde aparece</h2>

        {vehicle.whereFound !== null ? (
          <>
            <p className="mt-2 text-sm text-ink">{vehicle.whereFound}</p>
            <p className="mt-2 text-xs text-muted">
              {vehicle.whereAgreement
                ? agreementBlurb(vehicle.whereAgreement)
                : ""}{" "}
              Lo reportan{" "}
              {vehicle.whereGuides
                .map((id) => guidesById.get(id)?.label ?? id)
                .join(", ")}
              .
            </p>
            {vehicle.whereNote ? (
              <p className="mt-2 text-xs text-muted">
                <span className="font-semibold text-ink">
                  {ui.vehicles.note}{" "}
                </span>
                {vehicle.whereNote}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              Ninguna guía ha publicado dónde aparece este.
            </p>
            <p className="mt-2 text-xs text-muted">
              Casi todos los modelos base sin un sitio reportado son tráfico
              normal que sale por toda Leonida, así que no hay un único sitio
              al que mandarte. Preferimos decirlo antes que inventarnos el
              nombre de una calle y costarte un viaje. Si has visto uno de
              forma fiable,{" "}
              <Link href="#submit-evidence" className="text-accent hover:underline">
                cuéntanos dónde
              </Link>
              .
            </p>
          </>
        )}
      </section>

      <VehicleScanButton
        kind="base"
        slug={vehicle.slug}
        name={vehicle.name}
        tabSlug={vehicle.tab}
        tabName={tab?.name ?? "vehículos"}
      />

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Fact label="Pestaña" value={tab?.name ?? vehicle.tab} />
        <Fact label="Tipo" value={vehicle.gameClass} />
        <Fact
          label="Fabricante"
          value={vehicle.manufacturer ?? ui.vehicles.notBranded}
        />
        <Fact
          label="Cómo se consigue"
          /*
           * The comparison stays on the stored English value, and only the
           * printed label is translated. Routing the value itself through the
           * dictionary would have made this test false for all 272 base-game
           * vehicles, tagging every one of them as an extra.
           */
          value={availabilityLabel(vehicle.availability)}
          note={
            vehicle.availability === "Base game"
              ? undefined
              : "no viene en el juego estándar"
          }
        />
      </dl>

      {vehicle.request ? (
        <div className="mt-4 rounded-card border border-accent/40 bg-surface-2 p-4 text-sm">
          <h2 className="font-semibold text-ink">
            Alguien te lo va a pedir
          </h2>
          {/* The list name comes from the guides verbatim — "Moses request",
              "Randy's Wish List", "Military" — so it is quoted rather than
              folded into a sentence that would have to invent what it means,
              and it is not translated: it is their wording, not ours. */}
          <p className="mt-1 text-muted">
            Las guías lo ponen en la lista &laquo;{vehicle.request}&raquo;.
            {vehicle.requestSoleSource
              ? " Solo una guía lo pone en esa lista, así que tómalo como una pista."
              : " Todas las guías que hemos leído coinciden en que está en esa lista."}
          </p>
        </div>
      ) : null}

      {standouts.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-section">
            {standouts.length === 1
              ? "1 versión standout de este"
              : `${standouts.length} versiones standout de este`}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Ejemplares únicos hechos sobre el {vehicle.name}, cada uno aparcado
            en un sitio fijo. Se llevan en su propia pestaña y no cuentan para
            los 277.
          </p>
          <ul className="mt-3 space-y-2">
            {standouts.map((entry) => (
              <li
                key={entry.slug}
                className="rounded-card border border-line bg-surface p-3 text-sm"
              >
                <Link
                  href={standoutHref(entry)}
                  className="font-medium text-accent hover:underline"
                >
                  {entry.name}
                </Link>
                <p className="mt-0.5 text-muted">
                  {entry.area ? `${entry.area} — ` : ""}
                  {entry.location ?? "sitio exacto sin reportar"}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold text-ink">
          Cómo sabemos el nombre
        </h2>
        <p className="mt-2 text-muted">
          {agreementBlurb(vehicle.nameAgreement)} Lo mencionan{" "}
          {vehicle.nameGuides
            .map((id) => guidesById.get(id)?.label ?? id)
            .join(", ")}
          .{" "}
          {vehicle.nameAgreement === "one"
            ? "Esa guía lee los nombres del propio menú de Progreso del juego, así que lo más probable es que esté bien, pero nadie ha comprobado cómo se escribe contra una segunda lista."
            : ""}
        </p>
        <p className="mt-2 text-xs text-muted">
          <span className="rounded border border-line px-1.5 py-0.5">
            {agreementLabel(vehicle.nameAgreement)}
          </span>
        </p>
      </section>

      <Faq path={vehicleHref(vehicle)} entries={faq} heading={fill(ui.common.questionsAbout, { name: vehicle.name })} structured={indexable} />

      <div id="submit-evidence">
        <SubmitEvidence
          entityId={`vehicle-${vehicle.slug}`}
          entityName={vehicle.name}
          path={vehicleHref(vehicle)}
          contentVersion={manifest.contentVersion}
        />
      </div>

      {siblings.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-section">
            Otros {inSentence(vehicle.gameClass)}
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {siblings.map((other) => (
              <li key={other.slug}>
                <Link
                  href={vehicleHref(other)}
                  className="inline-flex rounded-full border border-line bg-surface/60 px-3.5 py-1.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
                >
                  {other.name}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            <Link
              href={vehicleClassPath(vehicle.tab)}
              className="font-medium text-accent hover:underline"
            >
              Ver {tab?.total ? `los ${tab.total} ` : ""}
              {(tab?.name ?? "vehículos").toLowerCase()} →
            </Link>
          </p>
        </section>
      ) : null}

      <p className="mt-8 text-xs text-muted">
        Los registros de vehículos se reconstruyeron por última vez el{" "}
        {formatDate(getVehicles().builtAt)}.
      </p>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: ui.nav.links.vehicles, path: PATHS.vehicles },
          {
            name: tab?.name ?? vehicle.tab,
            path: vehicleClassPath(vehicle.tab),
          },
          { name: vehicle.name, path: vehicleHref(vehicle) },
        ])}
      />
    </Container>
  );
}

/**
 * A class name dropped into a sentence.
 *
 * Headings here are sentence case, so "Other Industrial Vehicles" reads wrong
 * — but a blanket `.toLowerCase()` turns "SUVs" into "suvs", which reads
 * worse. Words that start with an uppercase run are left alone; everything
 * else comes down.
 */
function inSentence(gameClass: string): string {
  return gameClass
    .split(" ")
    .map((word) => (/^[A-Z]{2,}/.test(word) ? word : word.toLowerCase()))
    .join(" ");
}

function Fact({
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
      <dd className="mt-0.5 text-sm font-medium text-ink">{value}</dd>
      {note ? <dd className="mt-0.5 text-[11px] text-muted">{note}</dd> : null}
    </div>
  );
}
