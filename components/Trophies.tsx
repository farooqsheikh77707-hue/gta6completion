"use client";

import { useState } from "react";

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
import {
  isConfirmed,
  isCrossChecked,
  needsVerificationBadge,
} from "@/lib/types";
import type { VerificationStatus } from "@/lib/types";

/**
 * Trophies, tracked as their own system and reported out of 55.
 *
 * Never folded into the official 100% figure or the Atlas catalogue. The
 * platinum is shown as following from the other 54 rather than as something
 * to tick separately.
 */
export function Trophies({ trophies }: { trophies: Trophy[] }) {
  const { checked, settings } = useProgress();

  const summary = summariseTrophies(trophies, checked);
  const platinumDone = isPlatinumEarned(trophies, checked);

  if (summary.total === 0) {
    return (
      <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
        The trophy list isn&rsquo;t published yet.
      </p>
    );
  }

  return (
    <>
      <div className="sticky top-0 z-20 mb-5 border-b border-line bg-bg/95 py-3 backdrop-blur-sm md:top-[var(--header-h)]">
        <div className="flex items-center gap-3">
          <span className="shrink-0 text-3xl leading-none font-bold tabular-nums">
            {summary.earned}
            <span className="text-muted">/{summary.total}</span>
          </span>

          <div className="min-w-0 flex-1">
            <div
              role="progressbar"
              aria-label="Trophies earned"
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
              trophies earned. Counted on its own — not part of the 100%
              figure.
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
              Hidden {summary.hiddenEarned}/{summary.hiddenTotal}
            </li>
          ) : null}
        </ul>
      </div>

      {platinumDone ? null : (
        <p className="mb-4 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-muted">
          The platinum follows from earning the other {summary.total - 1}. It
          ticks itself once they are all done.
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
                <h2 className="text-base font-semibold">
                  {TIER_LABEL[tier]}
                </h2>
                <span className="text-xs tabular-nums text-muted">
                  {tierSummary?.earned ?? 0} of {tierSummary?.total ?? 0}
                </span>
              </header>

              <ul>
                {inTier.map((trophy) => (
                  <TrophyRow
                    key={trophy.id}
                    trophy={trophy}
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
  spoilersOn,
  derivedDone,
}: {
  trophy: Trophy;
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
            onChange={() => toggle(trophy.id, hiddenNow ? "Hidden trophy" : trophy.name)}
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
                {hiddenNow ? "Hidden trophy" : trophy.name}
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
                {derivedDone ? <Badge tone="accent">Earned</Badge> : null}
              </span>
            </span>

            {hiddenNow ? (
              <span className="mt-0.5 block text-xs text-muted/80">
                Hidden in game, and usually a story moment. Reveal it only if
                you don&rsquo;t mind knowing.
              </span>
            ) : (
              <span className="mt-0.5 block text-xs text-muted">
                {trophy.requirement ?? (
                  <span className="text-warn/90">
                    No source states how this one unlocks.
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
            aria-label="Reveal this hidden trophy"
            className="row-tap w-11 shrink-0 border-l border-line text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <span aria-hidden="true">👁</span>
          </button>
        ) : null}
      </div>
    </li>
  );
}
