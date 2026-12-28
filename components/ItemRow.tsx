"use client";

import Link from "next/link";

import { useState } from "react";

import {
  Badge,
  ConflictBadge,
  CrossCheckedBadge,
  RequirementBadge,
  VerificationBadge,
} from "@/components/Badge";
import { useProgress } from "@/components/ProgressProvider";
import { Walkthrough } from "@/components/Walkthrough";
import { cx } from "@/lib/cx";
import { isSpoilerHidden, spoilerPlaceholder } from "@/lib/item-label";
import { PATHS } from "@/lib/paths";
import { publicMissionSlug } from "@/lib/public-slugs";
import {
  isConfirmed,
  isCrossChecked,
  needsVerificationBadge,
} from "@/lib/types";
import type { GroupKind, TrackedItem } from "@/lib/types";
import { fill, ui } from "@/lib/ui";
import { missionName } from "@/lib/mission-names";

/**
 * One checklist row.
 *
 * The whole row is the tap target: a real <label> wrapping a real checkbox,
 * at least 44px tall, so it works with one hand on a phone and with a keyboard
 * and screen reader unchanged.
 */
export function ItemRow({
  item,
  groupName,
  groupKind,
}: {
  item: TrackedItem;
  groupName: string;
  groupKind: GroupKind;
}) {
  const { isChecked, toggle, settings, countOf, setItemCount } = useProgress();
  const [revealed, setRevealed] = useState(false);

  const checked = isChecked(item.id);
  const hidden =
    !revealed && isSpoilerHidden(item.spoiler, settings.spoilers, checked);

  const placeholder = spoilerPlaceholder(groupName, groupKind, item.ordinal);
  const label = hidden ? placeholder : missionName(item);

  const secondary = [item.hint, item.notes].filter(Boolean).join("; ");
  const meta = [item.character, item.giver, item.region]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="border-b border-line last:border-b-0">
      <div className="flex items-stretch">
        <label
          className={cx(
            "row-tap flex flex-1 cursor-pointer items-center gap-3 px-3 py-2",
            "transition-colors hover:bg-surface-2",
            checked && "bg-accent/5",
          )}
        >
          <input
            type="checkbox"
            checked={checked}
            onChange={() => toggle(item.id, label, item.target)}
            style={{ accentColor: "var(--accent)" }}
            className="size-5 shrink-0 cursor-pointer"
          />

          <span className="min-w-0 flex-1">
            <span
              className={cx(
                "block text-[15px] leading-snug",
                hidden && "text-muted italic",
                checked && "text-muted line-through",
              )}
            >
              {label}
            </span>

            {!hidden && secondary ? (
              <span className="mt-0.5 block text-xs leading-snug text-muted">
                {secondary}
              </span>
            ) : null}

            {!hidden && meta ? (
              <span className="mt-0.5 block text-[11px] leading-snug text-muted/80">
                {meta}
              </span>
            ) : null}
          </span>

          <span className="flex shrink-0 flex-wrap items-center justify-end gap-1">
            <RequirementBadge value={item.requiredFor100} />
            {needsVerificationBadge(item.verification.status) ? (
              <VerificationBadge status={item.verification.status} />
            ) : null}
            {!isConfirmed(item.verification.status) &&
            isCrossChecked(item.evidence) ? (
              <CrossCheckedBadge agreement={item.evidence?.agreement ?? 0} />
            ) : null}
            {item.evidence && item.evidence.conflicts.length > 0 ? (
              <ConflictBadge conflicts={item.evidence.conflicts} />
            ) : null}
          </span>
        </label>

        {/*
         * Guide coverage, shown where it exists. The point is not decoration:
         * twelve of 101 missions have a walkthrough, and from the checklist
         * there was no way to tell which — so the ones we have written were
         * invisible to anyone browsing. The step count is the honest measure
         * of how much is there.
         *
         * Outside the label, because a link inside a <label> would fight the
         * checkbox for the click.
         */}
        {!hidden && item.walkthrough && item.walkthrough.steps.length > 0 ? (
          <Link
            href={`${PATHS.missions}/${publicMissionSlug(item.id)}`}
            className="row-tap flex shrink-0 items-center gap-1 border-l border-line px-3 text-xs font-medium text-accent transition-colors hover:bg-surface-2"
            title={fill(ui.item.guideTitle, {
              steps: String(item.walkthrough.steps.length),
              label,
            })}
          >
            {ui.item.guide}
            <span className="text-[10px] text-muted tabular-nums">
              {item.walkthrough.steps.length}
            </span>
          </Link>
        ) : null}

        {hidden ? (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="row-tap w-11 shrink-0 border-l border-line text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            aria-label={fill(ui.item.reveal, { placeholder })}
          >
            <span aria-hidden="true">👁</span>
          </button>
        ) : null}
      </div>

      {item.target !== null ? (
        <QuantityRow
          target={item.target}
          value={countOf(item.id, item.target)}
          label={label}
          onChange={(next) => setItemCount(item.id, next, item.target as number)}
        />
      ) : null}

      {item.missable ? <MissablePanel missable={item.missable} /> : null}

      {/* Only ever shown for a mission whose steps are published, and never
          while its own name is still hidden. */}
      {item.walkthrough && !hidden ? (
        <Walkthrough walkthrough={item.walkthrough} itemName={label} />
      ) : null}
    </li>
  );
}

/**
 * A requirement counted in units rather than ticked once.
 *
 * It only counts toward the percentage at the full target — the same way the
 * game's own completion counter treats it — but the running total and what is
 * left are shown, which is the part a player actually wants while grinding.
 */
function QuantityRow({
  target,
  value,
  label,
  onChange,
}: {
  target: number;
  value: number;
  label: string;
  onChange: (next: number) => void;
}) {
  const remaining = Math.max(0, target - value);
  const percent = Math.min(100, Math.floor((value / target) * 100));

  return (
    <div className="flex items-center gap-2 border-t border-line/60 bg-surface-2/40 px-3 py-1.5">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="tabular-nums text-muted">
            {value} {ui.common.of} {target}
          </span>
          <span className="tabular-nums text-muted/80">
            {remaining === 0
              ? ui.item.done
              : fill(ui.item.left, { count: String(remaining) })}
          </span>
        </div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface">
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(value - 1)}
          disabled={value <= 0}
          aria-label={fill(ui.item.oneFewer, { label })}
          className="row-tap w-9 rounded border border-line text-sm transition-colors hover:bg-surface disabled:opacity-40"
        >
          <span aria-hidden="true">−</span>
        </button>

        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={target}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-label={fill(ui.item.progressFor, {
            label,
            target: String(target),
          })}
          className="row-tap w-16 rounded border border-line bg-surface px-1 text-center text-[16px] tabular-nums"
        />

        <button
          type="button"
          onClick={() => onChange(value + 1)}
          disabled={value >= target}
          aria-label={fill(ui.item.oneMore, { label })}
          className="row-tap w-9 rounded border border-line text-sm transition-colors hover:bg-surface disabled:opacity-40"
        >
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Only ever rendered from verified `missable` data. No warning is shown from a
 * guess, so there is no "might be missable" state.
 */
function MissablePanel({
  missable,
}: {
  missable: NonNullable<TrackedItem["missable"]>;
}) {
  return (
    <details className="border-t border-line/60 bg-surface-2/50 px-3 pb-2">
      <summary className="row-tap flex cursor-pointer items-center text-xs font-medium text-warn">
        <span className="mr-1.5" aria-hidden="true">
          ⚠
        </span>
        {ui.item.missable}
      </summary>

      <dl className="mt-1 space-y-1.5 pb-1 text-xs text-muted">
        <Row label={ui.item.doFirst}>{missable.doBefore}</Row>
        <Row label={ui.item.locksAfter}>
          {missable.lockedAfterLabel ?? missable.lockedAfter}
        </Row>
        <Row label={ui.item.permanent}>
          {missable.permanent ? (
            <span className="text-danger">{ui.item.permanentYes}</span>
          ) : (
            ui.item.permanentNo
          )}
        </Row>
        {missable.alternative ? (
          <Row label={ui.item.alternative}>{missable.alternative}</Row>
        ) : null}
      </dl>
    </details>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-2">
      <dt className="w-24 shrink-0 text-muted/70">{label}</dt>
      <dd className="min-w-0 flex-1 text-ink/90">{children}</dd>
    </div>
  );
}

/**
 * An item that has since been marked removed but is still checked in this
 * browser. It never counts, and it is shown so the correction is visible
 * rather than silent.
 */
export function RemovedItemRow({ item }: { item: TrackedItem }) {
  const { uncheck } = useProgress();

  return (
    <li className="flex items-center gap-3 border-b border-line px-3 py-2 last:border-b-0">
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-muted line-through">
          {missionName(item)}
        </span>
        <span className="mt-0.5 block text-xs text-muted/80">
          {ui.item.removedNote}
        </span>
      </span>

      <Badge tone="danger">{ui.item.removed}</Badge>

      <button
        type="button"
        onClick={() => uncheck(item.id)}
        className="row-tap shrink-0 rounded border border-line px-2 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
      >
        {ui.item.clear}
      </button>
    </li>
  );
}
