"use client";

import { useState } from "react";

import { Badge, RequirementBadge, VerificationBadge } from "@/components/Badge";
import { useProgress } from "@/components/ProgressProvider";
import { cx } from "@/lib/cx";
import { isSpoilerHidden, spoilerPlaceholder } from "@/lib/item-label";
import { isConfirmed } from "@/lib/types";
import type { GroupKind, TrackedItem } from "@/lib/types";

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
  const { isChecked, toggle, settings } = useProgress();
  const [revealed, setRevealed] = useState(false);

  const checked = isChecked(item.id);
  const hidden =
    !revealed && isSpoilerHidden(item.spoiler, settings.spoilers, checked);

  const placeholder = spoilerPlaceholder(groupName, groupKind, item.ordinal);
  const label = hidden ? placeholder : item.name;

  const secondary = [item.hint, item.notes].filter(Boolean).join(" — ");
  const meta = [item.character, item.region].filter(Boolean).join(" · ");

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
            onChange={() => toggle(item.id, label)}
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
            {isConfirmed(item.verification.status) ? null : (
              <VerificationBadge status={item.verification.status} />
            )}
          </span>
        </label>

        {hidden ? (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="row-tap w-11 shrink-0 border-l border-line text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            aria-label={`Reveal the name of ${placeholder}`}
          >
            <span aria-hidden="true">👁</span>
          </button>
        ) : null}
      </div>

      {item.missable ? <MissablePanel missable={item.missable} /> : null}
    </li>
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
        Missable — what to do first
      </summary>

      <dl className="mt-1 space-y-1.5 pb-1 text-xs text-muted">
        <Row label="Do this first">{missable.doBefore}</Row>
        <Row label="Locks after">{missable.lockedAfter}</Row>
        <Row label="Permanent">
          {missable.permanent ? (
            <span className="text-danger">
              Yes — it cannot be recovered in this save
            </span>
          ) : (
            "No — it can still be done later"
          )}
        </Row>
        {missable.alternative ? (
          <Row label="Alternative">{missable.alternative}</Row>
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
          {item.name}
        </span>
        <span className="mt-0.5 block text-xs text-muted/80">
          Removed: was incorrect. It no longer counts toward your percentage.
        </span>
      </span>

      <Badge tone="danger">Removed</Badge>

      <button
        type="button"
        onClick={() => uncheck(item.id)}
        className="row-tap shrink-0 rounded border border-line px-2 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
      >
        Clear
      </button>
    </li>
  );
}
