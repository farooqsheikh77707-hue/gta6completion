"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useVehicleProgress } from "@/components/useVehicleProgress";
import { agreementLabel } from "@/lib/agreement";
import { mapAreaHref, resolveMapArea } from "@/lib/map-areas";
import { countScanned, vehicleKey } from "@/lib/vehicle-progress";
import { standoutHref } from "@/lib/vehicles";
import type { StandoutVehicle } from "@/lib/types";

/**
 * The standout one-offs, grouped by where they are, with a box to tick.
 *
 * Grouped by area rather than listed alphabetically because that is how
 * somebody uses this: they are in Port Gellhorn and want to know what is
 * worth a detour. Alphabetical would be a list to read; by area is a list to
 * act on — and with the ticks, a list to work through area by area.
 *
 * The counter is kept honest about what these are. None of the 281 count
 * toward 100%, so the number here is never phrased as progress toward
 * anything; it is just how many you have.
 */
export function StandoutChecklist({
  areas,
  baseHrefs,
  total,
}: {
  areas: readonly { name: string; entries: readonly StandoutVehicle[] }[];
  /** Base model slug → its page, resolved on the server where the data is. */
  baseHrefs: Record<string, string>;
  total: number;
}) {
  const { progress, ready, canSave, toggle, setMany } = useVehicleProgress();
  const [hideFound, setHideFound] = useState(false);

  const keys = useMemo(
    () =>
      areas.flatMap((area) =>
        area.entries.map((entry) => vehicleKey("standout", entry.slug)),
      ),
    [areas],
  );

  const found = countScanned(progress, keys);
  const foundSet = useMemo(
    () => new Set(progress.scanned),
    [progress.scanned],
  );

  const shown = useMemo(() => {
    if (!hideFound) return areas;

    return areas
      .map((area) => ({
        name: area.name,
        entries: area.entries.filter(
          (entry) => !foundSet.has(vehicleKey("standout", entry.slug)),
        ),
      }))
      // An area where everything is ticked disappears rather than leaving an
      // empty heading behind.
      .filter((area) => area.entries.length > 0);
  }, [areas, hideFound, foundSet]);

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHideFound((on) => !on)}
            aria-pressed={hideFound}
            className={`rounded-card border px-3 py-1.5 text-sm transition-colors ${
              hideFound
                ? "border-accent bg-accent/10 text-ink"
                : "border-line text-muted hover:border-line-strong hover:text-ink"
            }`}
          >
            Hide found
          </button>
          <button
            type="button"
            onClick={() => setMany(keys, false)}
            className="text-xs text-muted underline hover:text-ink"
          >
            Clear all
          </button>
        </div>

        {/* Suppressed until storage has been read, so the count does not
            start at zero and jump. */}
        <p className="text-sm text-muted tabular-nums" aria-live="polite">
          {ready ? (
            <>
              <span className="font-semibold text-ink">{found}</span> of {total}{" "}
              found
            </>
          ) : (
            <span className="opacity-0">loading</span>
          )}
        </p>
      </div>

      {ready && !canSave ? (
        <p className="mt-3 rounded-card border border-line-strong bg-surface-2 p-3 text-xs text-muted">
          This browser will not let the page save anything, so your ticks will
          be gone when you close the tab. Everything else on the page works as
          normal.
        </p>
      ) : null}

      {shown.length === 0 ? (
        <p className="mt-6 rounded-card border border-line bg-surface-2 p-4 text-sm text-muted">
          Every standout one-off is ticked. All {total} of them.
        </p>
      ) : null}

      {shown.map((area) => {
        const onMap = resolveMapArea(area.name);

        return (
        <section key={area.name} className="mt-8">
          <h2 className="flex flex-wrap items-baseline justify-between gap-2 text-section font-bold tracking-tight">
            {area.name}
            <span className="text-sm font-normal text-muted tabular-nums">
              {area.entries.length}
            </span>
          </h2>

          {/* One link per area rather than one per row: somebody working
              through Port Gellhorn wants the map open once, not twenty
              times. Absent where the name does not resolve to a region the
              map has. */}
          {onMap?.region ? (
            <p className="mt-1 text-xs">
              <Link
                href={mapAreaHref(onMap.region)}
                className="text-accent hover:underline"
              >
                Open the map on {onMap.region} →
              </Link>
            </p>
          ) : null}

          <ul className="mt-3 space-y-2">
            {area.entries.map((entry) => {
              const key = vehicleKey("standout", entry.slug);
              const checked = foundSet.has(key);

              return (
                <li
                  key={entry.slug}
                  id={entry.slug}
                  className={`rounded-card border p-3 text-sm transition-colors ${
                    checked
                      ? "border-accent/40 bg-surface-2"
                      : "border-line bg-surface"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(key)}
                      className="mt-0.5 size-5 shrink-0 accent-[var(--color-accent)]"
                      aria-label={`Found ${entry.name}`}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <Link
                          href={standoutHref(entry)}
                          className={`font-medium hover:text-accent ${
                            checked ? "text-muted line-through" : "text-ink"
                          }`}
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
                        {entry.baseSlug &&
                        entry.baseModel &&
                        baseHrefs[entry.baseSlug] ? (
                          <>
                            Built on{" "}
                            <Link
                              href={baseHrefs[entry.baseSlug]}
                              className="text-accent hover:underline"
                            >
                              {entry.baseModel}
                            </Link>
                          </>
                        ) : (
                          <span className="italic">
                            Base model not settled — the guides do not say
                            which year variant
                          </span>
                        )}
                      </p>

                      {entry.note ? (
                        <p className="mt-1 text-xs text-muted/80">
                          {entry.note}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
        );
      })}

      <p className="mt-6 text-xs text-muted">
        Ticks are kept in this browser only. They are separate from your 100%
        tracker and are not yet included in its export, so moving browsers will
        not bring them across.
      </p>
    </>
  );
}
