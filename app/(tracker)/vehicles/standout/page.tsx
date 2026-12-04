import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LastVerified } from "@/components/InfoSections";
import { agreementLabel } from "@/lib/agreement";
import { getManifest, getVehicles } from "@/lib/content";
import {
  byArea,
  disputedStandouts,
  standoutHref,
  vehicleTotals,
} from "@/lib/vehicles";
import {
  breadcrumbJsonLd,
  buildPageMetadata,
  nameListJsonLd,
} from "@/lib/seo";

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

const PATH = "/vehicles/standout";

export async function generateMetadata(): Promise<Metadata> {
  const totals = vehicleTotals(getVehicles());

  return buildPageMetadata({
    title: `All ${totals.standout} GTA 6 Standout Vehicles & Where to Find Them`,
    description:
      `Every standout one-off in GTA 6, grouped by area, with the base model each is built on. ` +
      `They do not count toward 100% completion — here is what each one is and who reported it.`,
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

  const faq = [
    {
      q: "Do standout vehicles count toward 100% in GTA 6?",
      a:
        `No. The requirement counts base models — 200 of the ${totals.base} — and the ` +
        `${totals.standout} standouts are tracked in their own tab. Finding one is worth doing ` +
        `because it is a unique car, not because it moves the counter.`,
    },
    {
      q: "How many standout vehicles are there?",
      a:
        `${totals.standout}, each named and placed. One guide's count said 280; we list 281 by ` +
        `name with the sources for each, and the difference of one has not been settled in game.`,
    },
    {
      q: "Why does a standout not say which base model it is?",
      a:
        `${totals.unlinkedStandouts} of them are built on a model that comes in two year ` +
        `variants, and no guide says which. Rather than pick one, those say what the options are.`,
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href="/vehicles" className="hover:text-ink">
          Vehicles
        </Link>{" "}
        / <span className="text-ink">Standout one-offs</span>
      </nav>

      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        GTA 6 standout vehicles
      </h1>
      <p className="mt-2 text-sm text-muted">
        All {totals.standout} unique one-offs, grouped by where they sit. None
        of them count toward 100% completion — they are their own tab in the
        Progress menu.
      </p>

      <div className="mt-5 rounded-card border border-line bg-surface-2 p-4 text-sm">
        <h2 className="font-semibold text-ink">How solid these locations are</h2>
        <p className="mt-1 text-muted">
          Unlike the base models, every standout has a reported spot — a
          one-off is parked somewhere fixed, so somebody could write it down.
          But 267 of the {totals.standout} rest on a single guide having done
          so. Each row says which, and {disputed.length}{" "}
          {disputed.length === 1 ? "has" : "have"} guides that flatly disagree.
        </p>
      </div>

      {disputed.length > 0 ? (
        <section className="mt-6 rounded-card border border-accent/40 bg-surface-2 p-4 text-sm">
          <h2 className="font-semibold text-ink">Guides disagree about these</h2>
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

      {areas.map((area) => (
        <section key={area.name} className="mt-8">
          <h2 className="flex flex-wrap items-baseline justify-between gap-2 text-section font-bold tracking-tight">
            {area.name}
            <span className="text-sm font-normal text-muted tabular-nums">
              {area.entries.length}
            </span>
          </h2>

          <ul className="mt-3 space-y-2">
            {area.entries.map((entry) => (
              <li
                key={entry.slug}
                id={entry.slug}
                className="rounded-card border border-line bg-surface p-3 text-sm"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <Link
                    href={standoutHref(entry)}
                    className="font-medium text-ink hover:text-accent"
                  >
                    {entry.name}
                  </Link>
                  <span className="text-xs text-muted">
                    {entry.manufacturer ?? ""}
                    {entry.gameClass ? ` · ${entry.gameClass}` : ""}
                  </span>
                </div>

                {entry.location ? (
                  <p className="mt-1 text-muted">{entry.location}</p>
                ) : (
                  <p className="mt-1 text-muted italic">
                    Area known, exact spot not reported
                  </p>
                )}

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                  {entry.locationAgreement ? (
                    <span
                      className={`inline-flex rounded border px-1.5 py-0.5 whitespace-nowrap ${
                        entry.locationAgreement === "conflict"
                          ? "border-accent/60 text-accent"
                          : entry.locationAgreement === "one"
                            ? "border-line text-muted"
                            : "border-line-strong text-ink"
                      }`}
                    >
                      {agreementLabel(entry.locationAgreement)}
                    </span>
                  ) : null}

                  {entry.availability !== "World" ? (
                    <span className="inline-flex rounded border border-accent/60 px-1.5 py-0.5 text-accent whitespace-nowrap">
                      {entry.availability}
                    </span>
                  ) : null}

                  {entry.access ? (
                    <span className="inline-flex rounded border border-line px-1.5 py-0.5 text-muted">
                      {entry.access}
                    </span>
                  ) : null}
                </div>

                <p className="mt-1.5 text-xs text-muted">
                  {entry.baseSlug && entry.baseModel ? (
                    <>
                      Built on{" "}
                      <Link
                        href={`/vehicles/${entry.tab}#${entry.baseSlug}`}
                        className="text-accent hover:underline"
                      >
                        {entry.baseModel}
                      </Link>
                    </>
                  ) : (
                    <span className="italic">
                      Base model not settled — the guides do not say which year
                      variant
                    </span>
                  )}
                </p>

                {entry.note ? (
                  <p className="mt-1 text-xs text-muted/80">{entry.note}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <Faq entries={faq} heading="Standout vehicle questions" />

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={nameListJsonLd(
          `All ${totals.standout} GTA 6 Standout Vehicles`,
          PATH,
          data.standout.map((entry) => entry.name),
        )}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Vehicles", path: "/vehicles" },
          { name: "Standout", path: PATH },
        ])}
      />
    </Container>
  );
}
