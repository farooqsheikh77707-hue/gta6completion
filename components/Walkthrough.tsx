"use client";

import { useState } from "react";

import { Badge, CrossCheckedBadge } from "@/components/Badge";
import { useProgress } from "@/components/ProgressProvider";
import { cx } from "@/lib/cx";
import { isCrossChecked } from "@/lib/types";
import type { Walkthrough as WalkthroughData } from "@/lib/types";

/**
 * A structured walkthrough, collapsed by default.
 *
 * Spoiler level is per step, not per mission, so a safe opening step stays
 * readable while a later one that gives the story away stays covered. Each
 * covered step is revealed on its own: revealing step 4 does not reveal 5.
 *
 * Nothing here renders unless real steps exist. We publish no invented
 * walkthrough, because an invented one reads exactly like a real one.
 */
export function Walkthrough({
  walkthrough,
  itemName,
}: {
  walkthrough: WalkthroughData;
  itemName: string;
}) {
  const { settings } = useProgress();
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(new Set());

  const reveal = (index: number) =>
    setRevealed((current) => new Set(current).add(index));

  return (
    <details className="border-t border-line/60 bg-surface-2/30 px-3 pb-2">
      <summary className="row-tap flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
        <span aria-hidden="true">☰</span>
        Walkthrough — {walkthrough.steps.length} step
        {walkthrough.steps.length === 1 ? "" : "s"}
        {isCrossChecked(walkthrough.evidence) ? (
          <CrossCheckedBadge
            agreement={walkthrough.evidence?.agreement ?? 0}
          />
        ) : null}
      </summary>

      {walkthrough.unlockedBy.length > 0 ? (
        <p className="mt-1.5 text-[11px] text-muted/80">
          Do these first: {walkthrough.unlockedBy.join(", ")}
        </p>
      ) : null}

      <ol className="mt-1.5 space-y-1.5">
        {walkthrough.steps.map((step, index) => {
          const hidden =
            step.spoiler && settings.spoilers && !revealed.has(index);

          return (
            <li key={index} className="flex gap-2 text-xs">
              <span className="w-4 shrink-0 text-right tabular-nums text-muted/70">
                {index + 1}
              </span>

              <span className="min-w-0 flex-1">
                {hidden ? (
                  <button
                    type="button"
                    onClick={() => reveal(index)}
                    className="text-left text-muted italic underline decoration-dotted hover:text-ink"
                    aria-label={`Reveal step ${index + 1} of ${itemName}`}
                  >
                    Hidden by spoiler-free mode — tap to read
                  </button>
                ) : (
                  <span className={cx(step.optional && "text-muted")}>
                    {step.text}
                  </span>
                )}

                {!hidden && step.choice ? (
                  <span className="mt-0.5 block text-[11px] text-muted/80">
                    Choice: {step.choice}
                  </span>
                ) : null}
              </span>

              {step.optional ? <Badge>Optional</Badge> : null}
            </li>
          );
        })}
      </ol>

      {walkthrough.rewards.length > 0 ? (
        <p className="mt-2 text-[11px] text-muted/80">
          Rewards: {walkthrough.rewards.join(" · ")}
        </p>
      ) : null}

      {walkthrough.unlocks.length > 0 ? (
        <p className="mt-1 text-[11px] text-muted/80">
          Unlocks: {walkthrough.unlocks.join(", ")}
        </p>
      ) : null}
    </details>
  );
}
