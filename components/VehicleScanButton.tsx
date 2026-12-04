"use client";

import Link from "next/link";

import { useVehicleProgress } from "@/components/useVehicleProgress";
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
            {kind === "base" ? "Have you scanned it?" : "Have you found it?"}
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {kind === "base"
              ? "One of the 277 base models. The 100% requirement asks for 200 of them."
              : "Standout one-offs are their own tab. Finding this one does not move the 100% counter."}
          </p>
        </div>

        {/* Held back until storage has been read, so the label cannot say
            "Mark as scanned" for a moment on a vehicle already ticked. */}
        <button
          type="button"
          onClick={() => toggle(key)}
          disabled={!ready}
          aria-pressed={scanned}
          aria-label={`${kind === "base" ? "Scanned" : "Found"} ${name}`}
          className={`row-tap shrink-0 rounded-card border px-4 text-sm font-medium transition-colors disabled:opacity-40 ${
            scanned
              ? "border-accent bg-accent/15 text-ink"
              : "border-line-strong text-ink hover:border-accent"
          }`}
        >
          {scanned
            ? kind === "base"
              ? "Scanned ✓"
              : "Found ✓"
            : kind === "base"
              ? "Mark as scanned"
              : "Mark as found"}
        </button>
      </div>

      <p className="mt-3 text-xs text-muted">
        <Link
          href={kind === "base" ? `/vehicles/${tabSlug}` : "/vehicles/standout"}
          className="text-accent hover:underline"
        >
          {kind === "base"
            ? `See how many ${tabName.toLowerCase()} you have →`
            : "See how many one-offs you have →"}
        </Link>
      </p>

      {ready && !canSave ? (
        <p className="mt-2 text-xs text-muted">
          This browser will not let the page save anything, so this tick will
          be gone when you close the tab. Everything else on the page works as
          normal.
        </p>
      ) : null}

      <p className="mt-2 text-xs text-muted">
        {/* Said on the page rather than in a help article, because it matters
            before somebody ticks 200 things, not after. */}
        Kept in this browser only, separate from your 100% tracker, and not yet
        included in its export.
      </p>
    </section>
  );
}
