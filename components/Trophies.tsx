"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import {
  Badge,
  ConflictBadge,
  CrossCheckedBadge,
  VerificationBadge,
} from "@/components/Badge";
import { useProgress } from "@/components/ProgressProvider";
import { cx } from "@/lib/cx";
import {
  isPlatinumEarned,
  summariseTrophies,
  TIER_LABEL,
  TIER_ORDER,
} from "@/lib/trophies";
import type { Trophy } from "@/lib/trophies";
import { DEMAND_HELP, DEMAND_LABEL } from "@/lib/trophy-roadmap";
import type { RoadmapRow } from "@/lib/trophy-roadmap";
import {
  isConfirmed,
  isCrossChecked,
  needsVerificationBadge,
} from "@/lib/types";
import type { VerificationStatus } from "@/lib/types";
import { fill, ui } from "@/lib/ui";

/**
 * Trophies, tracked as their own system and reported out of 55.
 *
 * Never folded into the official 100% figure or the Atlas catalogue. The
 * platinum is shown as following from the other 54 rather than as something
 * to tick separately.
 *
 * Each row carries what the trophy is counted through and where to go for it,
 * derived server-side in lib/trophy-roadmap.ts. That detail only renders once
 * a row is revealed: for a hidden trophy the walkthrough link names a mission,
 * and a link is as much of a spoiler as the text beside it.
 */
export function Trophies({
  trophies,
  rows = [],
}: {
  trophies: Trophy[];
  /** Derived links, by trophy id. Empty is fine; the rows just show less. */
  rows?: RoadmapRow[];
}) {
  const { checked, settings } = useProgress();

  const rowById = useMemo(
    () => new Map(rows.map((row) => [row.trophyId, row])),
    [rows],
  );

  const summary = summariseTrophies(trophies, checked);
  const platinumDone = isPlatinumEarned(trophies, checked);

  if (summary.total === 0) {
    return (
      <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
        {ui.trophies.notPublished}
      </p>
    );
  }

  return (
    <>
      <div className="sticky top-0 z-20 mb-5 border-b border-line bg-bg/95 py-3 backdrop-blur-sm md:top-[var(--header-h)]">
        <div className="flex items-center gap-3">
          <span className="shrink-0 figure text-3xl leading-none font-bold">
            {summary.earned}
            <span className="text-muted">/{summary.total}</span>
          </span>

          <div className="min-w-0 flex-1">
            <div
              role="progressbar"
              aria-label={ui.trophies.ariaEarned}
              aria-valuemin={0}
              aria-valuemax={summary.total}
              aria-valuenow={summary.earned}
              className="h-2 overflow-hidden rounded-full bg-surface-2"
            >
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{
                  width: `${Math.floor((summary.earned / summary.total) * 100)}%`,
                }}
              />
            </div>
            <p className="mt-1 text-xs text-muted">
              {ui.trophies.earnedSuffix}
            </p>
          </div>
        </div>

        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {summary.tiers.map((tier) => (
            <li key={tier.tier} className="tabular-nums">
              {TIER_LABEL[tier.tier]} {tier.earned}/{tier.total}
            </li>
          ))}
          {summary.hiddenTotal > 0 ? (
            <li className="tabular-nums">
              {ui.trophies.hiddenCount} {summary.hiddenEarned}/
              {summary.hiddenTotal}
            </li>
          ) : null}
        </ul>
      </div>

      {platinumDone ? null : (
        <p className="mb-4 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-muted">
          {fill(ui.trophies.platinumFollows, {
            count: String(summary.total - 1),
          })}
        </p>
      )}

      <div className="space-y-6">
        {TIER_ORDER.filter((tier) =>
          trophies.some((t) => t.status === "active" && t.tier === tier),
        ).map((tier) => {
          const inTier = trophies.filter(
            (trophy) => trophy.status === "active" && trophy.tier === tier,
          );
          const tierSummary = summary.tiers.find((s) => s.tier === tier);

          return (
            <section
              key={tier}
              id={tier}
              className="scroll-mt-32 overflow-hidden rounded-lg border border-line bg-surface"
            >
              <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line px-3 py-2.5">
                {/* h3: the tiers sit under the page's "All 55 trophies"
                    heading, so making them h2 flattened the outline. */}
                <h3 className="text-base font-semibold">
                  {TIER_LABEL[tier]}
                </h3>
                <span className="text-xs tabular-nums text-muted">
                  {tierSummary?.earned ?? 0} {ui.common.of}{" "}
                  {tierSummary?.total ?? 0}
                </span>
              </header>

              <ul>
                {inTier.map((trophy) => (
                  <TrophyRow
                    key={trophy.id}
                    trophy={trophy}
                    row={rowById.get(trophy.id) ?? null}
                    spoilersOn={settings.spoilers}
                    derivedDone={tier === "platinum" && platinumDone}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function TrophyRow({
  trophy,
  row,
  spoilersOn,
  derivedDone,
}: {
  trophy: Trophy;
  row: RoadmapRow | null;
  spoilersOn: boolean;
  derivedDone: boolean;
}) {
  const { isChecked, toggle } = useProgress();
  const [revealed, setRevealed] = useState(false);

  const checked = isChecked(trophy.id) || derivedDone;
  // Hidden trophies are almost all story beats, so spoiler mode covers them.
  const hiddenNow = trophy.hidden && spoilersOn && !checked && !revealed;

  const status = trophy.verification.status as VerificationStatus;

  return (
    <li className="border-b border-line last:border-b-0">
      <div className="flex items-stretch">
        <label className="row-tap flex flex-1 cursor-pointer items-start gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2">
          <input
            type="checkbox"
            checked={checked}
            disabled={derivedDone}
            onChange={() =>
              toggle(trophy.id, hiddenNow ? ui.trophies.hidden : trophy.name)
            }
            style={{ accentColor: "var(--accent)" }}
            className="mt-0.5 size-5 shrink-0 cursor-pointer disabled:opacity-60"
          />

          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span
                className={cx(
                  "text-[15px] leading-snug font-medium",
                  hiddenNow && "text-muted italic",
                  checked && "text-muted line-through",
                )}
              >
                {hiddenNow ? ui.trophies.hidden : trophy.name}
              </span>

              <span className="flex flex-wrap items-center gap-1">
                {needsVerificationBadge(status) ? (
                  <VerificationBadge status={status} />
                ) : null}
                {!isConfirmed(status) && isCrossChecked(trophy.evidence) ? (
                  <CrossCheckedBadge
                    agreement={trophy.evidence?.agreement ?? 0}
                  />
                ) : null}
                {trophy.evidence && trophy.evidence.conflicts.length > 0 ? (
                  <ConflictBadge conflicts={trophy.evidence.conflicts} />
                ) : null}
                {derivedDone ? (
                  <Badge tone="accent">{ui.trophies.earned}</Badge>
                ) : null}
              </span>
            </span>

            {hiddenNow ? (
              <span className="mt-0.5 block text-xs text-muted/80">
                {ui.trophies.hiddenHelp}
              </span>
            ) : (
              <span className="mt-0.5 block text-xs text-muted">
                {trophy.requirement ?? (
                  <span className="text-warn/90">
                    {ui.trophies.noSource}
                  </span>
                )}
              </span>
            )}
          </span>
        </label>

        {hiddenNow ? (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            aria-label={ui.trophies.reveal}
            className="row-tap w-11 shrink-0 border-l border-line text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <span aria-hidden="true">👁</span>
          </button>
        ) : null}
      </div>

      {/* Outside the label on purpose: a link inside it would toggle the
          checkbox instead of following. Hidden rows show nothing, because the
          walkthrough link names the mission the trophy is hiding. */}
      {row && !hiddenNow ? <TrophyDetail row={row} /> : null}
    </li>
  );
}

function TrophyDetail({ row }: { row: RoadmapRow }) {
  const hasLinks = row.where !== null || row.category !== null;
  if (!hasLinks && row.caveat === null && row.risk === null && !row.dependsOn) {
    return null;
  }

  return (
    <div className="border-t border-line/60 bg-surface-2/40 px-3 py-2 pl-11">
      {row.dependsOn && row.ask ? (
        <p className="text-[11px] text-muted">
          {ui.trophies.countedThrough}{" "}
          <span className="text-ink">{row.dependsOn}</span> ·{" "}
          {ui.trophies.trophyAsks}{" "}
          <span className="text-ink">{row.ask}</span>
          {row.hundredAsk ? (
            <>
              {" · "}
              {ui.trophies.hundredAsks}{" "}
              <span className="text-ink">{row.hundredAsk}</span>
            </>
          ) : null}
          {row.demand ? (
            <>
              {" · "}
              <span
                title={DEMAND_HELP[row.demand]}
                className={
                  row.demand === "beyond-100" ? "text-warn" : "text-muted"
                }
              >
                {DEMAND_LABEL[row.demand]}
              </span>
            </>
          ) : null}
        </p>
      ) : null}

      {row.caveat ? (
        <p className="mt-1 text-[11px] text-muted/90">
          <span className="font-semibold text-ink">
            {ui.trophies.careful}{" "}
          </span>
          {row.caveat}
        </p>
      ) : null}

      {/* A risk note never comes from a counter expiring — see trophyRisk. */}
      {row.risk ? (
        <p
          className={cx(
            "mt-1 text-[11px]",
            row.risk.level === "permanent" ? "text-warn" : "text-muted/90",
          )}
        >
          <span className="font-semibold">
            {/* The third case is the one that matters: a warning attached to
                a trophy is NOT the same as the trophy being missable, and
                the wording has to keep saying so. */}
            {row.risk.level === "permanent"
              ? `${ui.trophies.canBeMissed} `
              : row.risk.level === "disputed"
                ? `${ui.badge.conflict}: `
                : `${ui.trophies.warnedNotMissable} `}
          </span>
          {row.risk.note}
        </p>
      ) : null}

      {row.why ? (
        <p className="text-[11px] text-muted/90">{row.why}</p>
      ) : null}

      {hasLinks ? (
        <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
          {row.where ? (
            <Link
              href={row.where.href}
              className="font-medium text-accent hover:underline"
            >
              {row.where.label} →
            </Link>
          ) : null}
          {row.category ? (
            <Link
              href={row.category.href}
              className="text-accent hover:underline"
            >
              {row.category.label} →
            </Link>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
