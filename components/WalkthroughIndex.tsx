"use client";

import { PATHS } from "@/lib/paths";
import Link from "next/link";

import { useProgress } from "@/components/ProgressProvider";
import { isSpoilerHidden, itemLabel } from "@/lib/item-label";
import { missionSlug } from "@/lib/missions";
import type { TrackedGroup, TrackedItem } from "@/lib/types";

/**
 * The index of mission walkthroughs.
 *
 * It used to be one flat grid of 101 identical cards, each carrying the
 * mission name, its chapter and a step count — so "Chapter 1: Just Like
 * Paradise" appeared twenty-two times in a column, and the only thing that
 * varied between rows was a number. Comparing the page against gtabase.com
 * made the gap obvious: their listing groups by chapter, numbers the
 * missions, and gives each one a line saying what it is.
 *
 * We already had that line. Every mission carries a spoiler-free `hint`
 * written for exactly this purpose, and it was being shown in the tracker
 * further down the page and nowhere else. So this is mostly a matter of
 * surfacing content that already existed.
 *
 * It is a client component for one reason: spoilers.
 *
 * Eleven missions are spoiler-flagged, most of Chapter 5 among them, and
 * the old grid rendered `mission.name` straight out — on a page whose own
 * description promises "spoiler-free names until you reveal them". Hiding a
 * name depends on a preference that lives in the browser, so the index has
 * to run where that preference is. It uses the same `itemLabel` as the
 * checklist, which is the point of that function existing: the two can
 * never disagree about whether a name is currently hidden.
 *
 * The hint is hidden alongside the name. A one-line summary of a mission
 * you are being protected from naming gives the game away just as well.
 */

type Entry = { mission: TrackedItem; chapter: TrackedGroup };

export function WalkthroughIndex({ entries }: { entries: Entry[] }) {
  const { checked, settings } = useProgress();

  if (entries.length === 0) return null;

  // Group in encounter order, which is already chapter order.
  const chapters: { chapter: TrackedGroup; missions: TrackedItem[] }[] = [];
  for (const entry of entries) {
    const last = chapters[chapters.length - 1];
    if (last && last.chapter.id === entry.chapter.id) {
      last.missions.push(entry.mission);
    } else {
      chapters.push({ chapter: entry.chapter, missions: [entry.mission] });
    }
  }

  // Numbered across the whole story, not restarting per chapter: people
  // say "mission 47", and a per-chapter number would need the chapter
  // quoted with it to mean anything.
  let position = 0;

  return (
    <div className="mt-4 space-y-6">
      {chapters.map(({ chapter, missions }) => (
        <section key={chapter.id}>
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-1.5">
            <h3 className="font-display text-base font-semibold text-ink">
              {chapter.name}
            </h3>
            <span className="shrink-0 text-xs tabular-nums text-muted">
              {missions.length} con guía
            </span>
          </div>

          <ul className="mt-2">
            {missions.map((mission) => {
              position += 1;

              const isChecked = checked.has(mission.id);
              const hidden = isSpoilerHidden(
                mission.spoiler,
                settings.spoilers,
                isChecked,
              );

              const label = itemLabel(
                mission,
                chapter.name,
                chapter.kind,
                settings.spoilers,
                isChecked,
              );

              return (
                <li key={mission.id}>
                  <Link
                    href={`${PATHS.missions}/${missionSlug(mission.id)}`}
                    className="row-tap flex items-baseline gap-3 rounded border-b border-line/60 px-2 py-2 transition-colors last:border-0 hover:bg-surface-2"
                  >
                    <span className="w-7 shrink-0 text-right text-xs tabular-nums text-muted">
                      {position}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-ink">
                        {label}
                      </span>
                      {/* Hidden with the name: summarising a mission you are
                          not allowed to name defeats the point. */}
                      {!hidden && mission.hint ? (
                        <span className="mt-0.5 block text-sm text-muted">
                          {mission.hint}
                        </span>
                      ) : null}
                    </span>

                    <span className="shrink-0 text-xs tabular-nums text-muted">
                      {mission.walkthrough?.steps.length ?? 0} pasos
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
