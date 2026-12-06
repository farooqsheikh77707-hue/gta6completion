"use client";

import Link from "next/link";

import { useVehicleProgress } from "@/components/useVehicleProgress";
import { PATHS, vehicleClassPath } from "@/lib/paths";
import { fill, ui } from "@/lib/ui";
import { isScanned, vehicleKey } from "@/lib/vehicle-progress";
import type { VehicleKind } from "@/lib/vehicle-progress";

/**
 * The tick on one vehicle's own page.
 *
 * Deliberately does not show "88 of 277 scanned" alongside it. Getting that
 * number right needs the full list of keys to compare against, and shipping
 * 277 slugs into each of 277 static pages to render one stat is a lot of
 * payload for a figure the tab page and the hub already show properly. A
 * count derived from the stored keys alone would drift the moment a vehicle
 * was renamed, and a tracker that quietly overcounts is worse than one that
 * sends you somewhere to look.
 *
 * So: the state of this one vehicle, what it means, and a link.
 */
export function VehicleScanButton({
  kind,
  slug,
  name,
  tabSlug,
  tabName,
}: {
  kind: VehicleKind;
  slug: string;
  name: string;
  /** Where to send somebody for the running total. */
  tabSlug: string;
  tabName: string;
}) {
  const { progress, ready, canSave, toggle } = useVehicleProgress();

  const key = vehicleKey(kind, slug);
  const scanned = isScanned(progress, key);

  return (
    <section
      className={`mt-6 rounded-card border p-4 transition-colors ${
        scanned ? "border-accent/50 bg-accent/5" : "border-line bg-surface"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">
            {kind === "base"
              ? ui.vehicles.haveYouScanned
              : ui.vehicles.haveYouFound}
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {kind === "base"
              ? ui.vehicles.oneOfBase
              : ui.vehicles.standoutNote}
          </p>
        </div>

        {/* Held back until storage has been read, so the label cannot say
            "Mark as scanned" for a moment on a vehicle already ticked. */}
        <button
          type="button"
          onClick={() => toggle(key)}
          disabled={!ready}
          aria-pressed={scanned}
          aria-label={fill(
            kind === "base" ? ui.vehicles.ariaScanned : ui.vehicles.ariaFound,
            { name },
          )}
          className={`row-tap shrink-0 rounded-card border px-4 text-sm font-medium transition-colors disabled:opacity-40 ${
            scanned
              ? "border-accent bg-accent/15 text-ink"
              : "border-line-strong text-ink hover:border-accent"
          }`}
        >
          {scanned
            ? kind === "base"
              ? ui.vehicles.scanned
              : ui.vehicles.found
            : kind === "base"
              ? ui.vehicles.markScanned
              : ui.vehicles.markFound}
        </button>
      </div>

      <p className="mt-3 text-xs text-muted">
        <Link
          href={
            kind === "base"
              ? vehicleClassPath(tabSlug)
              : PATHS.rareCars
          }
          className="text-accent hover:underline"
        >
          {kind === "base"
            ? fill(ui.vehicles.seeHowMany, { tab: tabName.toLowerCase() })
            : ui.vehicles.seeOneOffs}
        </Link>
      </p>

      {ready && !canSave ? (
        <p className="mt-2 text-xs text-muted">{ui.ticks.noStorageOne}</p>
      ) : null}

      <p className="mt-2 text-xs text-muted">
        {/* Said on the page rather than in a help article, because it matters
            before somebody ticks 200 things, not after. */}
        {ui.ticks.localOnlyShort}
      </p>
    </section>
  );
}
