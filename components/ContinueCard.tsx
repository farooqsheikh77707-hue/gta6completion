"use client";

import Link from "next/link";

import { useProgress } from "@/components/ProgressProvider";
import { computeGroupCompletion } from "@/lib/completion";
import type { CompletionGroupInput } from "@/lib/completion";
import { groupHref } from "@/lib/routes";

/**
 * "Continue where you left off" — the first thing a returning visitor sees.
 * Renders nothing on a first visit, or once that category is finished.
 */
export function ContinueCard({
  allGroups,
}: {
  allGroups: CompletionGroupInput[];
}) {
  const { ready, lastCategory, checked } = useProgress();

  if (!ready || !lastCategory) return null;

  const group = allGroups.find((candidate) => candidate.id === lastCategory);
  if (!group) return null;

  const result = computeGroupCompletion(group, checked);
  const remaining = result.requiredEffectiveTotal - result.requiredCompleted;

  if (remaining <= 0) return null;

  return (
    <Link
      href={groupHref(group.kind, group.slug)}
      className="mb-4 flex items-center gap-3 rounded-lg border border-accent/40 bg-accent/5 px-3 py-3 transition-colors hover:border-accent/70"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted">Continue</span>
        <span className="block truncate font-semibold">{group.name}</span>
        <span className="block text-xs text-muted">
          {remaining} left of {result.requiredEffectiveTotal}
        </span>
      </span>

      <span aria-hidden="true" className="shrink-0 text-accent">
        →
      </span>
    </Link>
  );
}
