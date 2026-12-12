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
        Guía: {walkthrough.steps.length}{" "}
        {walkthrough.steps.length === 1 ? "paso" : "pasos"}
        {isCrossChecked(walkthrough.evidence) ? (
          <CrossCheckedBadge
            agreement={walkthrough.evidence?.agreement ?? 0}
          />
        ) : null}
      </summary>

      {/* unlockedBy and unlocks hold mission ids ("m-prologue"), which used
          to be printed as they were. The mission's own page lists both by
          name, so the inline view leaves them out rather than show ids. */}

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
                    aria-label={`Mostrar el paso ${index + 1} de ${itemName}`}
                  >
                    Oculto por el modo sin spoilers: toca para leerlo
                  </button>
                ) : (
                  <span className={cx(step.optional && "text-muted")}>
                    {step.text}
                  </span>
                )}

                {!hidden && step.choice ? (
                  <span className="mt-0.5 block text-[11px] text-muted/80">
                    Tú eliges: {step.choice}
                  </span>
                ) : null}
              </span>

              {step.optional ? <Badge>Opcional</Badge> : null}
            </li>
          );
        })}
      </ol>

      {walkthrough.rewards.length > 0 ? (
        <p className="mt-2 text-[11px] text-muted/80">
          Recompensas: {walkthrough.rewards.join(" · ")}
        </p>
      ) : null}

    </details>
  );
}
