"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useVehicleProgress } from "@/components/useVehicleProgress";
import { PATHS, vehicleClassPath } from "@/lib/paths";
import { fill, ui } from "@/lib/ui";
import {
  countScanned,
  orphanedVehicleKeys,
  scanSummary,
  vehicleKey,
} from "@/lib/vehicle-progress";

/**
 * How far through the vehicle requirement you are.
 *
 * This is the thing the 100% tracker cannot tell you. There, vehicles are one
 * checkbox: either you have scanned 200 or you have not. Here the same
 * requirement is 277 boxes, and the number that matters is not "143 of 277"
 * but "57 more to go" — because 77 of the 277 are spare and nobody needs to
 * be told they are at 52% when they are 71% of the way to finished.
 *
 * Reads a shared store, so ticking a box on a tab page and coming back here
 * shows the new number without a refresh.
 */
export function VehicleProgressPanel({
  baseSlugs,
  standoutSlugs,
  required,
}: {
  baseSlugs: readonly string[];
  standoutSlugs: readonly string[];
  /** From the requirement itself, not typed in here. */
  required: number;
}) {
  const { progress, ready, canSave, clear } = useVehicleProgress();
  const [confirming, setConfirming] = useState(false);

  const baseKeys = useMemo(
    () => baseSlugs.map((slug) => vehicleKey("base", slug)),
    [baseSlugs],
  );
  const standoutKeys = useMemo(
    () => standoutSlugs.map((slug) => vehicleKey("standout", slug)),
    [standoutSlugs],
  );

  const summary = scanSummary(progress, baseKeys, required);
  const standoutsFound = countScanned(progress, standoutKeys);

  // Compared against every key the site knows, not one page's worth, or the
  // standouts would all read as orphaned ticks on a base-model page.
  const orphans = useMemo(
    () => orphanedVehicleKeys(progress, [...baseKeys, ...standoutKeys]).length,
    [progress, baseKeys, standoutKeys],
  );

  const started = summary.scanned > 0 || standoutsFound > 0;

  if (!ready) {
    // A fixed-height placeholder, so the rest of the page does not jump down
    // a line the moment storage is read.
    return <div className="mt-5 h-[132px] rounded-card border border-line bg-surface" />;
  }

  return (
    <section className="mt-5 rounded-card border border-line-strong bg-surface-2 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-base font-semibold text-ink">
          {started ? ui.vehicles.yourVehicles : ui.vehicles.trackScanned}
        </h2>
        <p className="text-sm text-muted tabular-nums" aria-live="polite">
          {fill(ui.vehicles.neededCount, {
            scanned: String(summary.scanned),
            required: String(summary.required),
          })}
          {summary.scanned > 0 ? ` · ${summary.percent}%` : ""}
        </p>
      </div>

      {/* The bar measures the 200, not the 277. Decorative, because the
          numbers above already say it in words. */}
      <div
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-300"
          style={{ width: `${summary.percent}%` }}
        />
      </div>

      <p className="mt-3 text-sm text-muted">
        {summary.met ? (
          <>
            <span className="font-medium text-ink">
              {ui.vehicles.metLead}
            </span>{" "}
            {fill(ui.vehicles.metBody, {
              scanned: String(summary.scanned),
              total: String(summary.total),
              required: String(summary.required),
            })}
            <Link
              href={PATHS.completion}
              className="text-accent hover:underline"
            >
              {ui.vehicles.checklist100}
            </Link>
            .
          </>
        ) : started ? (
          <>
            <span className="font-medium text-ink">
              {fill(ui.vehicles.startedLead, {
                remaining: String(summary.remaining),
              })}
            </span>{" "}
            {fill(ui.vehicles.startedBody, {
              total: String(summary.total),
              required: String(summary.required),
              spare: String(summary.spare),
              remaining: String(summary.remaining),
            })}
          </>
        ) : (
          fill(ui.vehicles.notStarted, {
            required: String(summary.required),
            total: String(summary.total),
          })
        )}
      </p>

      <p className="mt-2 text-sm text-muted">
        {ui.vehicles.standoutsLabel}{" "}
        <span className="text-ink tabular-nums">
          {fill(ui.vehicles.standoutsCount, {
            found: String(standoutsFound),
            total: String(standoutKeys.length),
          })}
        </span>{" "}
        {ui.vehicles.standoutsTail}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        <Link
          href={vehicleClassPath("cars")}
          className="text-accent hover:underline"
        >
          {ui.vehicles.startTicking}
        </Link>

        {started ? (
          confirming ? (
            <span className="flex items-center gap-2">
              Clear all {summary.scanned + standoutsFound} ticks?
              <button
                type="button"
                onClick={() => {
                  clear();
                  setConfirming(false);
                }}
                className="font-medium text-accent underline hover:text-ink"
              >
                {ui.vehicles.yesClear}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="underline hover:text-ink"
              >
                {ui.vehicles.keepThem}
              </button>
            </span>
          ) : (
            /* Two taps, because there is no undo and somebody could have a
               few hundred ticks in here. */
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="underline hover:text-ink"
            >
              {ui.vehicles.clearEvery}
            </button>
          )
        ) : null}
      </div>

      {!canSave ? (
        <p className="mt-3 rounded-card border border-line bg-surface p-3 text-xs text-muted">
          {ui.ticks.noStorage}
        </p>
      ) : null}

      {orphans > 0 ? (
        <p className="mt-3 rounded-card border border-line bg-surface p-3 text-xs text-muted">
          {orphans === 1
            ? ui.ticks.orphanVehicleOne
            : fill(ui.ticks.orphanVehicleMany, { count: String(orphans) })}
        </p>
      ) : null}

      <p className="mt-3 text-xs text-muted">{ui.ticks.localOnly}</p>
    </section>
  );
}
