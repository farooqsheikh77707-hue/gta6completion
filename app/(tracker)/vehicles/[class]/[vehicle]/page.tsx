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
  breadcrumbJsonLd,
  buildPageMetadata,
  formatDate,
  vehicleCardImage,
} from "@/lib/seo";
import type { BaseVehicle, VehiclesData } from "@/lib/types";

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
 * a title reading "— Where to Find It" on a page that cannot say where would
 * be the kind of result that gets clicked once and never again.
 */
function titleFor(vehicle: BaseVehicle): string {
  return vehicle.whereFound !== null
    ? `GTA 6 ${vehicle.name} Location — Where to Find It`
    : `GTA 6 ${vehicle.name} — Class, Maker & 100% Status`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { class: classSlug, vehicle: slug } = await params;
  const data = getVehicles();
  const vehicle = find(data, classSlug, slug);

  if (!vehicle) return { title: "Not found", robots: { index: false } };

  const standouts = standoutsOf(data, vehicle.slug);

  return buildPageMetadata({
    title: titleFor(vehicle),
    description:
      vehicle.whereFound !== null
        ? `Where to find the ${vehicle.name} in GTA 6: ${vehicle.whereFound}. ` +
          `Filed under ${vehicle.gameClass}, and it counts toward the 100% vehicle requirement.`
        : `The ${vehicle.name} in GTA 6 — filed under ${vehicle.gameClass}, and it counts toward ` +
          `the 100% vehicle requirement. No guide has published a spawn for it` +
          (standouts.length > 0
            ? `, but ${standouts.length} standout one-off${standouts.length === 1 ? " is" : "s are"} built on it.`
            : `, and we do not guess.`),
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
      q: `Where do you find the ${vehicle.name} in GTA 6?`,
      a:
        vehicle.whereFound !== null
          ? `${vehicle.whereFound}. That is reported by ` +
            `${vehicle.whereGuides.length === 1 ? "one guide" : `${vehicle.whereGuides.length} guides`}, ` +
            `so treat it as ${vehicle.whereAgreement === "one" ? "a lead rather than a certainty" : "well attested"}.`
          : `Nobody has published a spawn for it. Most vehicles without one are ordinary traffic ` +
            `that appears all over Leonida, so there is no single place to send you — and a street ` +
            `name we invented would cost you a drive for nothing.`,
    },
    {
      q: `Does the ${vehicle.name} count toward 100%?`,
      a:
        `Yes. It is one of the 277 base models, and the requirement asks you to scan 200 of them. ` +
        `You can skip 77, so no single vehicle is compulsory.`,
    },
  ];

  if (standouts.length > 0) {
    faq.push({
      q: `Are there special versions of the ${vehicle.name}?`,
      a:
        `${standouts.length}. Standout one-offs are uniquely painted or modified versions parked in ` +
        `fixed spots. They are worth finding, but scanning one does not move the 100% counter — ` +
        `only the base model does.`,
    });
  }

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href="/vehicles" className="hover:text-ink">
          Vehicles
        </Link>{" "}
        /{" "}
        <Link href={`/vehicles/${vehicle.tab}`} className="hover:text-ink">
          {tab?.name ?? vehicle.tab}
        </Link>{" "}
        / <span className="text-ink">{vehicle.name}</span>
      </nav>

      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        GTA 6 {vehicle.name}
      </h1>
      <p className="mt-2 text-sm text-muted">
        {vehicle.gameClass}
        {vehicle.manufacturer ? ` · made by ${vehicle.manufacturer}` : ""}
        {vehicle.modelYear ? ` · ${vehicle.modelYear} model` : ""}. One of the{" "}
        {tab?.total ?? "?"} in the {tab?.name ?? "vehicle"} tab, and one of the
        277 base models that count toward 100%.
      </p>

      {/*
        The spawn, or the honest absence of one, is the whole reason somebody
        opened this page. It goes first and says which of the two it is in
        plain words.
      */}
      <section className="mt-6 rounded-card border border-line bg-surface p-4">
        <h2 className="text-base font-semibold text-ink">Where to find it</h2>

        {vehicle.whereFound !== null ? (
          <>
            <p className="mt-2 text-sm text-ink">{vehicle.whereFound}</p>
            <p className="mt-2 text-xs text-muted">
              {vehicle.whereAgreement
                ? agreementBlurb(vehicle.whereAgreement)
                : ""}{" "}
              Reported by{" "}
              {vehicle.whereGuides
                .map((id) => guidesById.get(id)?.label ?? id)
                .join(", ")}
              .
            </p>
            {vehicle.whereNote ? (
              <p className="mt-2 text-xs text-muted">
                <span className="font-semibold text-ink">Note: </span>
                {vehicle.whereNote}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              No guide has published a spawn for this one.
            </p>
            <p className="mt-2 text-xs text-muted">
              Most base models without a reported spot are ordinary traffic
              that appears across Leonida, so there is no single place to send
              you. We would rather say that than invent a street name and cost
              you a drive. If you have seen one reliably,{" "}
              <Link href="#submit-evidence" className="text-accent hover:underline">
                tell us where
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
        tabName={tab?.name ?? "vehicles"}
      />

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Fact label="Tab" value={tab?.name ?? vehicle.tab} />
        <Fact label="Kind" value={vehicle.gameClass} />
        <Fact label="Maker" value={vehicle.manufacturer ?? "Unbranded"} />
        <Fact
          label="Availability"
          value={vehicle.availability}
          note={
            vehicle.availability === "Base game"
              ? undefined
              : "not in the standard game"
          }
        />
      </dl>

      {vehicle.request ? (
        <div className="mt-4 rounded-card border border-accent/40 bg-surface-2 p-4 text-sm">
          <h2 className="font-semibold text-ink">
            Somebody asks you for this one
          </h2>
          {/* The list name comes from the guides verbatim — "Moses request",
              "Randy's Wish List", "Military" — so it is quoted rather than
              folded into a sentence that would have to invent what it means. */}
          <p className="mt-1 text-muted">
            Guides put this one on the &ldquo;{vehicle.request}&rdquo; list.
            {vehicle.requestSoleSource
              ? " Only one guide puts it on that list, so treat it as a lead."
              : " Every guide we read agrees it is on that list."}
          </p>
        </div>
      ) : null}

      {standouts.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-section font-bold tracking-tight">
            {standouts.length} standout version
            {standouts.length === 1 ? "" : "s"} of this
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            One-offs built on the {vehicle.name}, each parked somewhere fixed.
            They are tracked in their own tab and do not count toward the 277.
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
                  {entry.location ?? "exact spot not reported"}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold text-ink">
          How we know the name
        </h2>
        <p className="mt-2 text-muted">
          {agreementBlurb(vehicle.nameAgreement)} Named by{" "}
          {vehicle.nameGuides
            .map((id) => guidesById.get(id)?.label ?? id)
            .join(", ")}
          .{" "}
          {vehicle.nameAgreement === "one"
            ? "That guide reads the names out of the game's own Progress menu, so it is likely right — but nobody has checked this spelling against a second list."
            : ""}
        </p>
        <p className="mt-2 text-xs text-muted">
          <span className="rounded border border-line px-1.5 py-0.5">
            {agreementLabel(vehicle.nameAgreement)}
          </span>
        </p>
      </section>

      <Faq entries={faq} heading={`${vehicle.name} questions`} structured={indexable} />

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
          <h2 className="text-section font-bold tracking-tight">
            Other {inSentence(vehicle.gameClass)}
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {siblings.map((other) => (
              <li key={other.slug}>
                <Link
                  href={vehicleHref(other)}
                  className="inline-flex rounded-card border border-line px-3 py-1.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
                >
                  {other.name}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            <Link
              href={`/vehicles/${vehicle.tab}`}
              className="font-medium text-accent hover:underline"
            >
              All {tab?.total ?? ""} {(tab?.name ?? "vehicles").toLowerCase()} →
            </Link>
          </p>
        </section>
      ) : null}

      <p className="mt-8 text-xs text-muted">
        Vehicle records last rebuilt {formatDate(getVehicles().builtAt)}.
      </p>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Vehicles", path: "/vehicles" },
          { name: tab?.name ?? vehicle.tab, path: `/vehicles/${vehicle.tab}` },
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
