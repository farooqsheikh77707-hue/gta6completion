"use client";

import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/components/Badge";
import { useProgress } from "@/components/ProgressProvider";
import { cx } from "@/lib/cx";
import {
  CONFIDENCE_HELP,
  CONFIDENCE_LABEL,
} from "@/lib/missables";
import type { MissableClaim } from "@/lib/missables";

/**
 * The missable list.
 *
 * A client component for one reason: spoiler mode. A missable warning names
 * the mission or chapter it hangs off, and several of those are story beats,
 * so the name has to be hidden until the reader reveals it — the same rule the
 * checklist follows.
 */
export function MissableList({ claims }: { claims: MissableClaim[] }) {
  const { settings, isChecked } = useProgress();
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());

  if (claims.length === 0) {
    return (
      <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
        Nothing is published here yet. A missable warning gets acted on, so we
        only publish one once a source supports it.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {claims.map((claim) => {
        const done = isChecked(claim.entityId);
        const hidden =
          claim.spoiler &&
          settings.spoilers &&
          !done &&
          !revealed.has(claim.entityId);

        return (
          <li
            key={claim.entityId}
            className={cx(
              "overflow-hidden rounded-lg border bg-surface",
              claim.confidence === "permanent"
                ? "border-danger/40"
                : claim.confidence === "disputed"
                  ? "border-warn/40"
                  : "border-line",
            )}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line px-3 py-2">
              {/* h2: these are the page's top-level content under the h1,
                  and the explanatory sections after them are siblings. */}
              <h2 className="font-semibold">
                {hidden ? (
                  <button
                    type="button"
                    onClick={() =>
                      setRevealed((current) =>
                        new Set(current).add(claim.entityId),
                      )
                    }
                    className="text-muted italic underline decoration-dotted hover:text-ink"
                  >
                    Hidden by spoiler-free mode — tap to reveal
                  </button>
                ) : (
                  claim.entityName
                )}
              </h2>

              <span className="flex shrink-0 flex-wrap items-center gap-1.5">
                <Badge>{claim.kind}</Badge>
                <Badge
                  tone={
                    claim.confidence === "permanent"
                      ? "danger"
                      : claim.confidence === "disputed"
                        ? "warn"
                        : "neutral"
                  }
                  title={CONFIDENCE_HELP[claim.confidence]}
                >
                  {CONFIDENCE_LABEL[claim.confidence]}
                </Badge>
                {done ? <Badge tone="accent">Done</Badge> : null}
              </span>
            </div>

            <dl className="space-y-1.5 px-3 py-2.5 text-sm">
              <Row label="Do this first">{claim.missable.doBefore}</Row>
              <Row label="Locks after">
                {claim.missable.lockedAfterLabel ?? claim.missable.lockedAfter}
              </Row>

              <Row label="Gone for good?">
                {claim.missable.permanent === null ? (
                  <span className="text-warn">
                    Not established — see below
                  </span>
                ) : claim.missable.permanent ? (
                  <span className="text-danger">
                    Reported yes, for that save
                  </span>
                ) : (
                  "No — it can still be done later"
                )}
              </Row>

              {claim.missable.alternative ? (
                <Row label="Alternative">{claim.missable.alternative}</Row>
              ) : null}
            </dl>

            {claim.missable.dispute ? (
              <div className="border-t border-line/60 bg-warn/5 px-3 py-2.5 text-xs text-muted">
                <p className="font-medium text-warn">Why this is in doubt</p>
                <p className="mt-1">{claim.missable.dispute}</p>
              </div>
            ) : null}

            {claim.missable.evidence &&
            claim.missable.evidence.conflicts.length > 0 ? (
              <ul className="space-y-1 border-t border-line/60 px-3 py-2 text-xs text-muted/80">
                {claim.missable.evidence.conflicts.map((conflict) => (
                  <li key={conflict}>{conflict}</li>
                ))}
              </ul>
            ) : null}

            <p className="border-t border-line/60 px-3 py-2 text-xs">
              <Link href={claim.href} className="text-muted hover:text-accent">
                Track it →
              </Link>
            </p>
          </li>
        );
      })}
    </ul>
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
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <dt className="shrink-0 text-muted/80 sm:w-32">{label}</dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  );
}
