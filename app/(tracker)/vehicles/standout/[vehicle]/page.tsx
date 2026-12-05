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
  vehicleHref,
} from "@/lib/vehicles";
import {
  breadcrumbJsonLd,
  buildPageMetadata,
  vehicleCardImage,
} from "@/lib/seo";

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

  if (!entry) return { title: "Not found", robots: { index: false } };

  const where = entry.location ?? entry.area ?? "a fixed spot";

  return buildPageMetadata({
    title: `GTA 6 ${entry.name} — Where to Find This Standout`,
    description:
      `Where to find the ${entry.name} in GTA 6: ${where}` +
      (entry.area && entry.location ? `, ${entry.area}` : "") +
      `. A standout one-off${entry.baseModel ? ` built on the ${entry.baseModel}` : ""} — ` +
      `it does not count toward 100% completion.`,
    path: standoutHref(entry),
    // Every standout has a place and a source, so each page has something
    // worth finding. The base models are the ones that need a threshold.
    indexable: true,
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
      q: `Where is the ${entry.name} in GTA 6?`,
      a:
        entry.location !== null
          ? `${entry.location}${entry.area ? `, in ${entry.area}` : ""}. ` +
            (entry.locationAgreement === "one"
              ? "Only one guide has published this spot, so treat it as a lead."
              : entry.locationAgreement === "conflict"
                ? "Guides disagree about where it is — every reported spot is listed above."
                : "More than one guide reports the same spot.")
          : `It is in ${entry.area ?? "the world"}, but no guide has published the exact spot.`,
    },
    {
      q: `Does the ${entry.name} count toward 100%?`,
      a:
        "No. Standout one-offs are tracked in their own tab. Only the 277 base models count " +
        "toward the vehicle requirement, and that asks for 200 of them.",
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href="/vehicles" className="hover:text-ink">
          Vehicles
        </Link>{" "}
        /{" "}
        <Link href="/vehicles/standout" className="hover:text-ink">
          Standout one-offs
        </Link>{" "}
        / <span className="text-ink">{entry.name}</span>
      </nav>

      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        GTA 6 {entry.name}
      </h1>
      <p className="mt-2 text-sm text-muted">
        A standout one-off
        {entry.manufacturer ? ` by ${entry.manufacturer}` : ""}
        {entry.gameClass ? `, filed under ${entry.gameClass}` : ""}. It does
        not count toward the 100% vehicle requirement.
      </p>

      <section className="mt-6 rounded-card border border-line bg-surface p-4">
        <h2 className="text-base font-semibold text-ink">Where to find it</h2>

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
                    ? "see it on the map"
                    : `see ${mapArea.region} on the map`}
                </Link>
                {mapArea.landmarks !== null ? (
                  <span className="text-muted">
                    {" "}
                    ({mapArea.landmarks.toLocaleString("en-GB")} places marked)
                  </span>
                ) : null}
              </>
            ) : null}
          </p>
        ) : null}

        <p className="mt-1 text-sm text-ink">
          {entry.location ?? "Exact spot not reported — only the area is known."}
        </p>

        {entry.access ? (
          <p className="mt-2 text-sm text-accent">
            <span className="font-semibold">You will need: </span>
            {entry.access}
          </p>
        ) : null}

        {entry.locationAgreement ? (
          <p className="mt-2 text-xs text-muted">
            {agreementBlurb(entry.locationAgreement)}{" "}
            {entry.locationGuides.length > 0
              ? `Reported by ${entry.locationGuides
                  .map((id) => guidesById.get(id)?.label ?? id)
                  .join(", ")}.`
              : ""}
          </p>
        ) : null}

        {entry.note ? (
          <p className="mt-2 text-xs text-muted">
            <span className="font-semibold text-ink">Note: </span>
            {entry.note}
          </p>
        ) : null}

        <p className="mt-3 text-xs">
          <span className="inline-flex rounded border border-line px-1.5 py-0.5 text-muted">
            {entry.locationAgreement
              ? agreementLabel(entry.locationAgreement)
              : "Location not reported"}
          </span>
        </p>
      </section>

      <VehicleScanButton
        kind="standout"
        slug={entry.slug}
        name={entry.name}
        tabSlug={entry.tab}
        tabName={tab?.name ?? "vehicles"}
      />

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Fact label="Tab" value={tab?.name ?? entry.tab} />
        <Fact label="Kind" value={entry.gameClass ?? "Not stated"} />
        <Fact label="Maker" value={entry.manufacturer ?? "Unbranded"} />
        <Fact label="How you get it" value={entry.availability} />
      </dl>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold text-ink">What it is built on</h2>
        {base ? (
          <p className="mt-2 text-muted">
            A one-off version of the{" "}
            <Link
              href={vehicleHref(base)}
              className="font-medium text-accent hover:underline"
            >
              {base.name}
            </Link>
            . That base model is the one that counts toward 100% — scanning
            this version does not.
          </p>
        ) : (
          <p className="mt-2 text-muted">
            The guides do not say which year variant of the{" "}
            {entry.manufacturer ?? "base model"} this is built on
            {entry.note ? "" : ", so we have not picked one"}.
            {entry.note ? ` ${entry.note}` : ""}
          </p>
        )}
      </section>

      <Faq entries={faq} heading={`${entry.name} questions`} />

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
          <h2 className="text-section font-bold tracking-tight">
            {entry.area !== null &&
            related.every((other) => other.area === entry.area)
              ? `Also around ${entry.area}`
              : "More standout one-offs"}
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
                  {other.location ?? other.area ?? "Spot not reported"}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            <Link
              href="/vehicles/standout"
              className="font-medium text-accent hover:underline"
            >
              All {data.standout.length} standout one-offs →
            </Link>
          </p>
        </section>
      ) : null}

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Vehicles", path: "/vehicles" },
          { name: "Standout", path: "/vehicles/standout" },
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
