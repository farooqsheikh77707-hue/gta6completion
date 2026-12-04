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
import { findRequirement, requirementSlug } from "@/lib/requirements";
import { VEHICLE_REQUIREMENT_ID } from "@/lib/vehicle-progress";
import {
  disputedStandouts,
  editions,
  requestLists,
  singleSourcedNames,
  vehicleTotals,
} from "@/lib/vehicles";
import {
  breadcrumbJsonLd,
  buildPageMetadata,
  formatDate,
  nameListJsonLd,
} from "@/lib/seo";

/**
 * The vehicle database the catalogue page could only promise.
 *
 * /catalogue/vehicles answers "how many are there and how many must I scan",
 * which is the 100% question. This answers "which ones, and where", which is
 * the question somebody types a vehicle name into a search box to ask. The
 * two link to each other and neither repeats the other's job.
 */

const PATH = "/vehicles";

function title(base: number, standout: number): string {
  return `All ${base + standout} GTA 6 Vehicles — Full List & Spawn Locations`;
}

export async function generateMetadata(): Promise<Metadata> {
  const totals = vehicleTotals(getVehicles());

  return buildPageMetadata({
    title: title(totals.base, totals.standout),
    description:
      `Every vehicle in GTA 6 by name: the ${totals.base} base models that count toward 100% ` +
      `and the ${totals.standout} standout one-offs that do not. Each one says how many guides ` +
      `name it, and where it spawns when anybody has reported that.`,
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
      q: "How many vehicles are in GTA 6?",
      a:
        `${totals.base} base models, which are the ones the 100% checklist counts, plus ` +
        `${totals.standout} standout one-offs that do not count toward it. Other sites give ` +
        `totals from 130 to 558 because they mix those two groups together. We keep them apart, ` +
        `the way the game's own Progress menu does.`,
    },
    {
      q: "Do I have to scan every vehicle for 100%?",
      a:
        `No. The requirement asks for 200 of the ${totals.base} base models, so ${totals.base - 200} ` +
        `of them you never have to touch. None of the standout one-offs count toward it at all.`,
    },
    {
      q: "Where does each vehicle spawn?",
      a:
        `${totals.located} of the ${totals.base} base models have a spawn somebody has published. ` +
        `The other ${totals.unlocated} do not, and we leave those empty rather than guessing — most ` +
        `are ordinary traffic cars that turn up everywhere, so a named street would be worse than ` +
        `nothing.`,
    },
    {
      q: "What is a standout vehicle?",
      a:
        "A uniquely painted or modified one-off, parked somewhere specific rather than driving " +
        "around. They are worth finding and they are tracked separately, because scanning one " +
        "does not move the 100% counter.",
    },
  ];

  return (
    <Container width="content">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        Every GTA 6 vehicle, by name
      </h1>
      <p className="mt-2 text-sm text-muted">
        The {totals.base} base models the 100% checklist counts, and the{" "}
        {totals.standout} standout one-offs it does not. Each says how many
        guides name it, and where it spawns when anybody has reported that.
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Base models" value={String(totals.base)} note="count toward 100%" />
        <Stat label="Standout one-offs" value={String(totals.standout)} note="do not count" />
        <Stat
          label="With a spawn"
          value={String(totals.located)}
          note={`${totals.unlocated} have none published`}
        />
        <Stat label="Guides credited" value={String(totals.guides)} />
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
        <h2 className="font-semibold text-ink">What this list does not have</h2>
        <p className="mt-1 text-muted">
          {totals.unlocated} of the {totals.base} base models have no published
          spawn. Most are ordinary traffic cars that appear all over Leonida, so
          there is no single place to send you, and a street name we made up
          would cost you a drive. Those rows say so. The{" "}
          {totals.standout} standouts are different: every one has a reported
          location, because a one-off sits in a fixed spot.
        </p>
      </div>

      <section className="mt-8">
        <h2 className="text-section font-bold tracking-tight">
          Browse by Progress tab
        </h2>
        <p className="mt-1 text-sm text-muted">
          The same five tabs the game&rsquo;s own Progress menu uses, so the
          counts match what you see in game.
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {data.classes.map((entry) => {
            const located = data.base.filter(
              (vehicle) => vehicle.tab === entry.slug && vehicle.whereFound !== null,
            ).length;

            return (
              <li key={entry.slug}>
                <Link
                  href={`/vehicles/${entry.slug}`}
                  className="block h-full rounded-card border border-line bg-surface p-4 transition-colors hover:border-accent"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-ink">{entry.name}</span>
                    <span className="text-sm tabular-nums text-muted">
                      {entry.total}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-muted">
                    {located} with a reported spawn
                  </span>
                </Link>
              </li>
            );
          })}
          <li>
            <Link
              href="/vehicles/standout"
              className="block h-full rounded-card border border-accent/40 bg-surface-2 p-4 transition-colors hover:border-accent"
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-medium text-ink">Standout one-offs</span>
                <span className="text-sm tabular-nums text-muted">
                  {totals.standout}
                </span>
              </span>
              <span className="mt-1 block text-xs text-muted">
                All have a location · none count toward 100%
              </span>
            </Link>
          </li>
        </ul>
      </section>

      {requests.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-section font-bold tracking-tight">
            Cars somebody asks you for
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Randy and Moses ask for specific vehicles during the story. Where
            only one guide puts a car on a list, that is marked rather than
            folded in.
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {requests.map((list) => (
              <li
                key={list.name}
                className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-card border border-line bg-surface px-3 py-2"
              >
                <span className="text-ink">{list.name}</span>
                <span className="text-xs text-muted tabular-nums">
                  {list.total} vehicles
                  {list.soleSource > 0
                    ? ` · ${list.soleSource} named by a single guide`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {packs.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-section font-bold tracking-tight">
            Not in the standard game
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            These come with an edition or a subscription. Worth knowing before
            you go looking for one you cannot get.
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
        <h2 className="text-section font-bold tracking-tight">
          What we are least sure about
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          {thinNames.length} vehicles are named by a single guide, which is
          where a spelling mistake would hide. {disputed.length}{" "}
          {disputed.length === 1 ? "standout has" : "standouts have"} guides
          that contradict each other about where to find{" "}
          {disputed.length === 1 ? "it" : "them"}. Both are listed on their own
          pages rather than quietly smoothed over.
        </p>
        {disputed.length > 0 ? (
          <ul className="mt-3 space-y-1 text-sm">
            {disputed.map((entry) => (
              <li key={entry.slug}>
                <Link
                  href={`/vehicles/standout#${entry.slug}`}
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
        <h2 className="text-section font-bold tracking-tight">
          Where these come from
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">{data.provenance}</p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          The {data.guides.length} publications credited across these pages:{" "}
          {data.guides.map((guide) => guide.label).join(", ")}.
        </p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Last rebuilt {formatDate(data.builtAt)}. For how many vehicles the
          100% requirement actually asks for,{" "}
          <Link
            href="/catalogue/vehicles"
            className="text-accent hover:underline"
          >
            see the counts page
          </Link>
          .
        </p>
      </section>

      <Faq entries={faq} heading="Questions people ask about GTA 6 vehicles" />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={nameListJsonLd(
          title(totals.base, totals.standout),
          PATH,
          data.classes.map((entry) => entry.name),
        )}
      />
      <JsonLd data={breadcrumbJsonLd([{ name: "Vehicles", path: PATH }])} />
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
      <dd className="mt-0.5 font-display text-xl font-semibold tabular-nums text-ink">
        {value}
      </dd>
      {note ? <dd className="mt-0.5 text-[11px] text-muted">{note}</dd> : null}
    </div>
  );
}
