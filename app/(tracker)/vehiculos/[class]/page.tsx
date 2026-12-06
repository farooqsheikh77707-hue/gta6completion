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
  breadcrumbJsonLd,
  buildPageMetadata,
  nameListJsonLd,
} from "@/lib/seo";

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
  return `All ${total} GTA 6 ${name} — Full List & Spawns`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { class: slug } = await params;
  const data = getVehicles();
  const entry = data.classes.find((each) => each.slug === slug);

  if (!entry) return { title: "Not found", robots: { index: false } };

  const evidence = classEvidence(vehiclesInClass(data, slug));

  return buildPageMetadata({
    title: titleFor(entry.name, entry.total),
    description:
      `Every one of the ${entry.total} ${entry.name.toLowerCase()} in GTA 6, by name and maker. ` +
      `${evidence.located} have a spawn somebody has published; the rest say so rather than guessing.`,
    path: `/vehiculos/${slug}`,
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
      q: `How many ${lower} are in GTA 6?`,
      a:
        `${entry.total} base models, split across ${groups.length} kinds — ` +
        `${groups
          .slice(0, 4)
          .map((group) => `${group.entries.length} ${group.name.toLowerCase()}`)
          .join(", ")}` +
        `${groups.length > 4 ? ", and more" : ""}. They all count toward the vehicle requirement.`,
    },
    {
      q: `Where do the ${lower} spawn?`,
      a:
        evidence.located === 0
          ? `No guide has published a spawn for any of them yet, so this page gives you the ` +
            `names and says so rather than inventing places.`
          : `${evidence.located} of the ${entry.total} have a spawn somebody has published, and ` +
            `those are on the row. The other ${entry.total - evidence.located} do not — most turn ` +
            `up in ordinary traffic, so there is no one place to send you.`,
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href="/vehiculos" className="hover:text-ink">
          Vehicles
        </Link>{" "}
        / <span className="text-ink">{entry.name}</span>
      </nav>

      <h1 className="mt-2 text-page-title">
        GTA 6 {entry.name}
      </h1>
      <p className="mt-2 text-sm text-muted">
        All {entry.total} base models in the {entry.name} tab, across{" "}
        {groups.length} kinds. {evidence.located} have a spawn somebody has
        published.
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Vehicles" value={String(entry.total)} />
        <Stat label="Kinds" value={String(groups.length)} />
        <Stat
          label="3+ guides name it"
          value={String(evidence.nameAgreement["three-plus"])}
        />
        <Stat
          label="Spawn published"
          value={String(evidence.located)}
          note={`${entry.total - evidence.located} without`}
        />
      </dl>

      {evidence.nameAgreement.one > 0 ? (
        <div className="mt-4 rounded-card border border-line bg-surface-2 p-4 text-sm">
          <h2 className="font-semibold text-ink">
            {evidence.nameAgreement.one} of these names rest on one guide
          </h2>
          <p className="mt-1 text-muted">
            That guide reads the name out of the game&rsquo;s own Progress
            menu, so it is likely right — but nobody has checked the spelling
            against a second list. Those rows are labelled
            &ldquo;{agreementLabel("one")}&rdquo;, and the filter above the
            list will show just them.
          </p>
        </div>
      ) : null}

      <VehicleTable
        vehicles={vehicles}
        guides={data.guides}
        heading={`All ${entry.total} ${lower}`}
      />

      <section className="mt-10">
        <h2 className="text-section">
          How the {entry.total} break down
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
            <span>Adds up to</span>
            <span className="tabular-nums">{entry.total}</span>
          </li>
        </ul>
      </section>

      {standouts.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-section">
            {standouts.length} standout {lower} as well
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            One-offs built on these models, each parked somewhere specific.
            They do not count toward the 100% requirement, which is why they
            are not in the list above.
          </p>
          <p className="mt-2">
            <Link
              href="/coches-raros"
              className="font-medium text-accent hover:underline"
            >
              See the standout one-offs →
            </Link>
          </p>
        </section>
      ) : null}

      <Faq entries={faq} heading={`${entry.name} questions`} />

      <SubmitEvidence
        entityId={`vehicle-class-${slug}`}
        entityName={`the ${lower} list`}
        path={`/vehiculos/${slug}`}
        contentVersion={manifest.contentVersion}
      />

      <section className="mt-10">
        <h2 className="text-section">Other tabs</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {others.map((other) => (
            <li key={other.slug}>
              <Link
                href={`/vehiculos/${other.slug}`}
                className="inline-flex rounded-card border border-line px-3 py-1.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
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
        data={breadcrumbJsonLd([
          { name: "Vehicles", path: "/vehiculos" },
          { name: entry.name, path: `/vehiculos/${slug}` },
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
