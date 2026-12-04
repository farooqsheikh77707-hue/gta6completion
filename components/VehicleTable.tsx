"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useVehicleProgress } from "@/components/useVehicleProgress";
import { agreementBlurb, agreementLabel } from "@/lib/agreement";
import { countScanned, vehicleKey } from "@/lib/vehicle-progress";
import { vehicleHref } from "@/lib/vehicles";
import type { BaseVehicle, CardGuide } from "@/lib/types";

/**
 * A searchable, tickable list of vehicles — the thing the content audit asked
 * for, plus the thing the competitors do not have.
 *
 * They publish a few hundred names in a table. What they do not publish is
 * how well attested each one is, so this leads with that: a vehicle only one
 * guide names is labelled, and so is a spawn only one guide reports. 215 of
 * the 277 have no spawn at all and the row says so instead of leaving an
 * empty cell that reads like an oversight.
 *
 * And none of them let you tick one off. The 100% checklist has a single box
 * for "scan 200 of the 277", which tells a player nothing about which 200 or
 * how many are left, so the boxes are here where the names are.
 *
 * Rows rather than a table, for the reason the card checklist uses rows: a
 * spawn line runs to eighty characters and four columns of that are
 * unreadable on a phone. Here one shape works at both sizes.
 *
 * Filtering is client-side over at most 157 rows, so there is no index to
 * build and no request to make — typing filters what is already on the page.
 */

type Filter = "all" | "unscanned" | "located" | "thin" | "request";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unscanned", label: "Not scanned" },
  { id: "located", label: "Spawn reported" },
  { id: "thin", label: "Named by 1 guide" },
  { id: "request", label: "On a request list" },
];

export function VehicleTable({
  vehicles,
  guides,
  heading,
}: {
  vehicles: readonly BaseVehicle[];
  guides: readonly CardGuide[];
  heading: string;
}) {
  const { progress, ready, canSave, toggle, setMany } = useVehicleProgress();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const guidesById = useMemo(
    () => new Map(guides.map((guide) => [guide.id, guide])),
    [guides],
  );

  const keys = useMemo(
    () => vehicles.map((vehicle) => vehicleKey("base", vehicle.slug)),
    [vehicles],
  );

  const scanned = countScanned(progress, keys);
  const scannedSet = useMemo(
    () => new Set(progress.scanned),
    [progress.scanned],
  );

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return vehicles.filter((vehicle) => {
      if (filter === "located" && vehicle.whereFound === null) return false;
      if (filter === "thin" && vehicle.nameAgreement !== "one") return false;
      if (filter === "request" && vehicle.request === null) return false;
      if (
        filter === "unscanned" &&
        scannedSet.has(vehicleKey("base", vehicle.slug))
      ) {
        return false;
      }

      if (needle === "") return true;

      // Searched over everything printed on the row, so what matches is
      // always visible rather than hidden in a field nobody can see.
      const haystack = [
        vehicle.name,
        vehicle.manufacturer ?? "",
        vehicle.model,
        vehicle.gameClass,
        vehicle.whereFound ?? "",
        vehicle.request ?? "",
        vehicle.availability,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(needle);
    });
  }, [vehicles, query, filter, scannedSet]);

  /* Tick-all applies to what is on screen, not to the whole tab. Someone who
     has searched "Declasse" and ticked all means those eleven; a button that
     silently ticked 157 would be a different button. */
  const shownKeys = useMemo(
    () => rows.map((vehicle) => vehicleKey("base", vehicle.slug)),
    [rows],
  );
  const filtered = rows.length !== vehicles.length;

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-section font-bold tracking-tight">{heading}</h2>

        {/* Suppressed until storage has been read, so the count does not
            start at zero and jump. */}
        <p className="text-sm text-muted tabular-nums" aria-live="polite">
          {ready ? (
            <>
              <span className="font-semibold text-ink">{scanned}</span> of{" "}
              {vehicles.length} scanned
            </>
          ) : (
            <span className="opacity-0">loading</span>
          )}
        </p>
      </div>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name, maker or place"
          aria-label="Search vehicles by name, manufacturer or place"
          /* 16px minimum, or iOS Safari zooms the page on focus. */
          className="row-tap w-full rounded-card border border-line-strong bg-surface px-3 text-[16px] sm:max-w-xs"
        />

        <div className="flex flex-wrap gap-2">
          {FILTERS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setFilter(entry.id)}
              aria-pressed={filter === entry.id}
              className={`rounded-card border px-3 py-1.5 text-sm transition-colors ${
                filter === entry.id
                  ? "border-accent bg-accent/10 text-ink"
                  : "border-line text-muted hover:border-line-strong hover:text-ink"
              }`}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-2 text-sm text-muted tabular-nums" aria-live="polite">
        Showing {rows.length} of {vehicles.length}
      </p>

      {rows.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
          <button
            type="button"
            onClick={() => setMany(shownKeys, true)}
            className="underline hover:text-ink"
          >
            {filtered
              ? `Tick these ${rows.length}`
              : `Tick all ${vehicles.length}`}
          </button>
          <button
            type="button"
            onClick={() => setMany(shownKeys, false)}
            className="underline hover:text-ink"
          >
            {filtered ? "Clear these" : "Clear this tab"}
          </button>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <p className="mt-4 rounded-card border border-line bg-surface-2 p-4 text-sm text-muted">
          {filter === "unscanned" && query.trim() === "" ? (
            <>Every vehicle in this tab is ticked.</>
          ) : (
            <>
              Nothing matches that. Try a maker like &ldquo;Declasse&rdquo;, or
              a place like &ldquo;Capri&rdquo;.
            </>
          )}
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {rows.map((vehicle) => {
            const key = vehicleKey("base", vehicle.slug);
            return (
              <VehicleRow
                key={vehicle.slug}
                vehicle={vehicle}
                scanned={scannedSet.has(key)}
                onToggle={() => toggle(key)}
                expanded={expanded === vehicle.slug}
                onExpand={() =>
                  setExpanded((current) =>
                    current === vehicle.slug ? null : vehicle.slug,
                  )
                }
                guidesById={guidesById}
              />
            );
          })}
        </ul>
      )}

      <div className="mt-4 space-y-2 text-xs text-muted">
        {ready && !canSave ? (
          <p className="rounded-card border border-line-strong bg-surface-2 p-3">
            This browser will not let the page save anything, so your ticks
            will be gone when you close the tab. Everything else on the page
            works as normal.
          </p>
        ) : null}

        {/* Said here rather than discovered on a second device. */}
        <p>
          Ticks are kept in this browser only. They are separate from your 100%
          tracker and are not yet included in its export, so moving browsers
          will not bring them across.
        </p>
      </div>
    </section>
  );
}

function VehicleRow({
  vehicle,
  scanned,
  onToggle,
  expanded,
  onExpand,
  guidesById,
}: {
  vehicle: BaseVehicle;
  scanned: boolean;
  onToggle: () => void;
  expanded: boolean;
  onExpand: () => void;
  guidesById: Map<string, CardGuide>;
}) {
  const detailId = `vehicle-${vehicle.slug}`;

  return (
    <li
      id={vehicle.slug}
      className={`rounded-card border p-3 transition-colors ${
        scanned ? "border-accent/40 bg-surface-2" : "border-line bg-surface"
      }`}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={scanned}
          onChange={onToggle}
          className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]"
          aria-label={`Scanned ${vehicle.name}`}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            {/* The name is the link to its own page. Without this the 277
                individual pages would be reachable only from the sitemap,
                which is how a long tail gets built and then ignored. */}
            <Link
              href={vehicleHref(vehicle)}
              className={`font-medium hover:text-accent ${
                scanned ? "text-muted line-through" : "text-ink"
              }`}
            >
              {vehicle.name}
            </Link>
            <span className="text-xs text-muted">{vehicle.gameClass}</span>
          </div>

          {/*
            The spawn, or the fact that nobody has published one. The second
            is said in words rather than left as blank space, because a blank
            cell reads as a page that is unfinished instead of a world that
            has not been written down yet.
          */}
          <p className="mt-1 text-sm text-muted">
            {vehicle.whereFound ?? (
              <span className="italic">
                No spawn published — most are ordinary traffic
              </span>
            )}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Tag tone={vehicle.nameAgreement === "one" ? "thin" : "good"}>
              {agreementLabel(vehicle.nameAgreement)}
            </Tag>
            {vehicle.whereAgreement ? (
              <Tag tone={vehicle.whereAgreement === "one" ? "thin" : "good"}>
                Spawn: {agreementLabel(vehicle.whereAgreement).toLowerCase()}
              </Tag>
            ) : null}
            {vehicle.request ? (
              <Tag tone="warn">
                {vehicle.request}
                {vehicle.requestSoleSource ? " (1 guide)" : ""}
              </Tag>
            ) : null}
            {vehicle.availability !== "Base game" ? (
              <Tag tone="warn">{vehicle.availability}</Tag>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onExpand}
            aria-expanded={expanded}
            aria-controls={detailId}
            className="mt-2 text-xs text-accent underline hover:text-ink"
          >
            {expanded ? "Hide details" : "Details and sources"}
          </button>

          {expanded ? (
            <div
              id={detailId}
              className="mt-2 space-y-2 border-t border-line pt-2 text-xs text-muted"
            >
              <p>
                <span className="font-semibold text-ink">Maker: </span>
                {vehicle.manufacturer ?? "Not branded in the Progress menu"}
                {vehicle.modelYear ? ` · model year ${vehicle.modelYear}` : ""}
              </p>

              <p>
                <span className="font-semibold text-ink">Name: </span>
                {agreementBlurb(vehicle.nameAgreement)}{" "}
                {vehicle.nameGuides
                  .map((id) => guidesById.get(id)?.label ?? id)
                  .join(", ")}
              </p>

              {vehicle.whereFound !== null ? (
                <p>
                  <span className="font-semibold text-ink">Spawn: </span>
                  {vehicle.whereAgreement
                    ? agreementBlurb(vehicle.whereAgreement)
                    : ""}{" "}
                  {vehicle.whereGuides
                    .map((id) => guidesById.get(id)?.label ?? id)
                    .join(", ")}
                </p>
              ) : (
                <p>
                  <span className="font-semibold text-ink">Spawn: </span>
                  Nobody has published one. We will not guess, so this stays
                  empty until a guide or a player reports it.
                </p>
              )}

              {vehicle.whereNote ? (
                <p>
                  <span className="font-semibold text-ink">Note: </span>
                  {vehicle.whereNote}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/** Words carry the meaning; colour only reinforces it. */
function Tag({
  tone,
  children,
}: {
  tone: "good" | "thin" | "warn";
  children: React.ReactNode;
}) {
  const className =
    tone === "good"
      ? "border-line-strong text-ink"
      : tone === "thin"
        ? "border-line text-muted"
        : "border-accent/60 text-accent";

  return (
    <span
      className={`inline-flex rounded border px-1.5 py-0.5 text-[11px] whitespace-nowrap ${className}`}
    >
      {children}
    </span>
  );
}
