"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useVehicleProgress } from "@/components/useVehicleProgress";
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
          {started ? "Your vehicles" : "Track the ones you have scanned"}
        </h2>
        <p className="text-sm text-muted tabular-nums" aria-live="polite">
          <span className="font-semibold text-ink">{summary.scanned}</span> of{" "}
          {summary.required} needed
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
              That is the requirement met.
            </span>{" "}
            You have scanned {summary.scanned} of the {summary.total} base
            models and only needed {summary.required}, so tick the vehicle box
            on the{" "}
            <Link
              href="/gta-6-100-percent-completion"
              className="text-accent hover:underline"
            >
              100% checklist
            </Link>
            .
          </>
        ) : started ? (
          <>
            <span className="font-medium text-ink">
              {summary.remaining} more to go.
            </span>{" "}
            There are {summary.total} base models and you need {summary.required}
            , so {summary.spare} of them you never have to touch — pick
            whichever {summary.remaining} are easiest.
          </>
        ) : (
          <>
            The 100% checklist has one box for vehicles: scan {summary.required}{" "}
            of the {summary.total} base models. Tick them off as you go and this
            tells you how many are left, rather than leaving you to count a
            menu.
          </>
        )}
      </p>

      <p className="mt-2 text-sm text-muted">
        Standout one-offs:{" "}
        <span className="text-ink tabular-nums">
          {standoutsFound} of {standoutKeys.length}
        </span>{" "}
        found. None of those count toward 100% — they are their own tab in the
        Progress menu.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        <Link href="/vehicles/cars" className="text-accent hover:underline">
          Start ticking →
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
                Yes, clear
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="underline hover:text-ink"
              >
                Keep them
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
              Clear every tick
            </button>
          )
        ) : null}
      </div>

      {!canSave ? (
        <p className="mt-3 rounded-card border border-line bg-surface p-3 text-xs text-muted">
          This browser will not let the page save anything, so ticks will be
          gone when you close the tab. Everything else works as normal.
        </p>
      ) : null}

      {orphans > 0 ? (
        <p className="mt-3 rounded-card border border-line bg-surface p-3 text-xs text-muted">
          {orphans} saved {orphans === 1 ? "tick does" : "ticks do"} not match
          any vehicle on the site any more, probably because one was renamed.
          Nothing has been deleted, and they are not counted above.
        </p>
      ) : null}

      <p className="mt-3 text-xs text-muted">
        Ticks are kept in this browser only. They are separate from your 100%
        tracker and are not yet included in its export, so moving browsers will
        not bring them across.
      </p>
    </section>
  );
}
