"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { itemLabel } from "@/lib/item-label";

import { Badge } from "@/components/Badge";
import { Icon, categoryIcon } from "@/components/Icon";
import { ItemRow, RemovedItemRow } from "@/components/ItemRow";
import { PlaythroughSwitcher } from "@/components/PlaythroughSwitcher";
import { useProgress } from "@/components/ProgressProvider";
import { track } from "@/lib/analytics";
import {
  COMPLETION_LABEL_TEXT,
  computeCompletion,
} from "@/lib/completion";
import type { CompletionGroupInput, GroupCompletion } from "@/lib/completion";
import type { TrackedGroup } from "@/lib/types";

/**
 * The checklist itself.
 *
 * `allGroups` is a slim, site-wide projection so the overall percentage is the
 * same number on every page. `displayGroups` is the full content for this page
 * only, which keeps per-page JS down.
 */
export type ItemFilter = "all" | "remaining" | "completed";

export function Tracker({
  allGroups,
  displayGroups,
  lastVerified,
  emptyMessage = "Being mapped — check back",
}: {
  allGroups: CompletionGroupInput[];
  displayGroups: TrackedGroup[];
  lastVerified?: string | null;
  emptyMessage?: string;
}) {
  const { checked, ready, settings, setSetting, noteCategory } = useProgress();

  // "Remaining only" is the persisted hideCompleted preference; "completed" is
  // a transient view, so it is not written to storage.
  const [filter, setFilter] = useState<ItemFilter>(
    settings.hideCompleted ? "remaining" : "all",
  );
  const [search, setSearch] = useState("");

  function changeFilter(next: ItemFilter) {
    setFilter(next);
    setSetting({ hideCompleted: next === "remaining" });
  }

  const query = search.trim().toLowerCase();

  const overall = useMemo(
    () => computeCompletion(allGroups, checked),
    [allGroups, checked],
  );

  const byId = useMemo(() => {
    const map = new Map<string, GroupCompletion>();
    for (const group of overall.groups) map.set(group.groupId, group);
    return map;
  }, [overall.groups]);

  const [activeGroupId, setActiveGroupId] = useState<string | null>(
    displayGroups[0]?.id ?? null,
  );

  // Keep the section currently on screen reflected in the sticky header.
  useEffect(() => {
    if (displayGroups.length <= 1) return;

    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("[data-group-section]"),
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const onScreen = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          )[0];

        const id = onScreen?.target.getAttribute("data-group-section");
        if (id) setActiveGroupId(id);
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [displayGroups]);

  // "Continue where you left off" (phase 1) reads this.
  useEffect(() => {
    if (ready && activeGroupId) noteCategory(activeGroupId);
  }, [activeGroupId, noteCategory, ready]);

  // Fire category_completed only on the transition into 100%.
  const previousPercent = useRef<Record<string, number>>({});
  useEffect(() => {
    if (!ready) return;

    for (const group of overall.groups) {
      const before = previousPercent.current[group.groupId];
      if (before !== undefined && before < 100 && group.percent === 100) {
        track("category_completed", { kind: group.kind });
      }
      previousPercent.current[group.groupId] = group.percent;
    }
  }, [overall.groups, ready]);

  const activeGroup = activeGroupId ? byId.get(activeGroupId) : undefined;

  return (
    <>
      <StickyHeader
        overall={overall}
        activeGroup={displayGroups.length > 1 ? activeGroup : undefined}
        filter={filter}
        onFilterChange={changeFilter}
        search={search}
        onSearchChange={setSearch}
      />

      <div className="space-y-6">
        {displayGroups.map((group) => {
          const result = byId.get(group.id);
          if (!result) return null;

          const active = group.items.filter(
            (item) => item.status === "active",
          );

          const visible = active.filter((item) => {
            const isChecked = checked.has(item.id);

            if (filter === "remaining" && isChecked) return false;
            if (filter === "completed" && !isChecked) return false;

            if (query === "") return true;
            // Match the name as it is currently shown, so searching can never
            // surface a name that spoiler mode is hiding.
            return itemLabel(
              item,
              group.name,
              group.kind,
              settings.spoilers,
              isChecked,
            )
              .toLowerCase()
              .includes(query);
          });

          const removedButChecked = group.items.filter(
            (item) => item.status === "removed" && checked.has(item.id),
          );

          return (
            <section
              key={group.id}
              id={group.id}
              data-group-section={group.id}
              className="scroll-mt-32 overflow-hidden rounded-lg border border-line bg-surface"
            >
              <header className="border-b border-line px-3 py-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h2 className="flex items-center gap-2 text-base font-semibold">
                    <Icon
                      name={categoryIcon(group.slug)}
                      className="size-5 shrink-0 text-accent-2"
                    />
                    {group.name}
                  </h2>
                  <GroupCounts group={group} result={result} />
                </div>

                {group.blurb ? (
                  <p className="mt-1 text-xs text-muted">{group.blurb}</p>
                ) : null}
              </header>

              {active.length === 0 ? (
                <EmptyGroup message={emptyMessage} lastVerified={lastVerified} />
              ) : visible.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted">
                  {query !== ""
                    ? "Nothing here matches your search."
                    : filter === "remaining"
                      ? "Everything here is checked off."
                      : "Nothing here is checked off yet."}
                </p>
              ) : (
                <ul>
                  {visible.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      groupName={group.name}
                      groupKind={group.kind}
                    />
                  ))}
                </ul>
              )}

              {removedButChecked.length > 0 ? (
                <div className="border-t border-line bg-surface-2/40">
                  <h3 className="px-3 pt-2 text-xs font-semibold text-muted uppercase">
                    Removed since you checked them
                  </h3>
                  <ul className="mt-1">
                    {removedButChecked.map((item) => (
                      <RemovedItemRow key={item.id} item={item} />
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>
    </>
  );
}

/** Overall % and the current category % stay visible while scrolling. */
function StickyHeader({
  overall,
  activeGroup,
  filter,
  onFilterChange,
  search,
  onSearchChange,
}: {
  overall: ReturnType<typeof computeCompletion>;
  activeGroup?: GroupCompletion;
  filter: ItemFilter;
  onFilterChange: (next: ItemFilter) => void;
  search: string;
  onSearchChange: (next: string) => void;
}) {
  const tone =
    overall.label === "verified-100"
      ? "accent"
      : overall.label === "requirements-confirmed"
        ? "neutral"
        : "warn";

  return (
    <div className="sticky top-0 z-20 mb-5 border-b border-line bg-bg/95 py-3 backdrop-blur-sm md:top-[var(--header-h)]">
      <div className="flex items-center gap-3">
        {/*
          Rendered from real totals, not gated on storage. The server and the
          first client render both see an empty checked set, so they agree on
          "0% of N" — which is the true state for a new visitor, and is what a
          crawler reads instead of a placeholder dash.
        */}
        <span className="w-[4.5rem] shrink-0 text-3xl leading-none font-bold tabular-nums">
          {overall.percent}%
        </span>

        <div className="min-w-0 flex-1">
          <div
            role="progressbar"
            aria-label="Overall completion of known items"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={overall.percent}
            className="h-2 overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200"
              style={{ width: `${overall.percent}%` }}
            />
          </div>

          <p className="mt-1 truncate text-xs text-muted">
            {overall.requiredCompleted} of {overall.requiredEffectiveTotal}{" "}
            known required items
            {overall.optionalEffectiveTotal > 0 ? (
              <>
                {" · "}Optional: {overall.optionalCompleted} of{" "}
                {overall.optionalEffectiveTotal}
              </>
            ) : null}
          </p>
        </div>

        <span className="shrink-0">
          <Badge
            tone={tone}
            title={
              overall.provisional
                ? overall.provisionalReasons.slice(0, 6).join("\n")
                : "Every required total is confirmed and no item is unclear."
            }
          >
            {COMPLETION_LABEL_TEXT[overall.label]}
          </Badge>
        </span>
      </div>

      {activeGroup ? (
        <p className="mt-1.5 truncate text-xs text-muted">
          <span className="text-ink/80">{activeGroup.name}</span>
          {" — "}
          {`${activeGroup.requiredCompleted} of ${activeGroup.requiredEffectiveTotal} (${activeGroup.percent}%)`}
        </p>
      ) : null}

      <div className="mt-2 flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Search by name</span>
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search by name"
            /* 16px keeps iOS Safari from zooming in on focus. */
            className="row-tap w-full rounded border border-line bg-surface px-2.5 text-[16px]"
          />
        </label>

        <label className="shrink-0">
          <span className="sr-only">Filter items</span>
          <select
            value={filter}
            onChange={(event) =>
              onFilterChange(event.target.value as ItemFilter)
            }
            className="row-tap rounded border border-line bg-surface px-2 text-sm"
          >
            <option value="all">Show all</option>
            <option value="remaining">Remaining only</option>
            <option value="completed">Completed only</option>
          </select>
        </label>
      </div>
    </div>
  );
}

function GroupCounts({
  group,
  result,
}: {
  group: TrackedGroup;
  result: GroupCompletion;
}) {
  const optional = group.requiredFor100 === false;
  const completed = optional ? result.optionalCompleted : result.requiredCompleted;
  const shownTotal =
    group.total !== null && !group.totalConfirmed
      ? group.total
      : optional
        ? result.optionalEffectiveTotal
        : result.requiredEffectiveTotal;

  const known = optional ? result.optionalEffectiveTotal : result.requiredKnownCount;
  const totalIsAClaim = group.total !== null && !group.totalConfirmed;

  return (
    <div className="text-right text-xs text-muted">
      <span className="tabular-nums">
        {optional ? "Optional: " : ""}
        {completed} of {shownTotal}
        {totalIsAClaim ? " (not all mapped yet)" : ""}
      </span>

      {totalIsAClaim ? (
        <span className="block text-[11px] text-muted/80">
          {known === 0
            ? "The total is sourced, but none are listed here yet, so none count toward the percentage."
            : `The percentage counts the ${known} mapped so far.`}
        </span>
      ) : null}

      {result.unclearCount > 0 ? (
        <span className="block text-[11px] text-warn/90">
          {result.unclearCount} unclear if they count
        </span>
      ) : null}
    </div>
  );
}

function EmptyGroup({
  message,
  lastVerified,
}: {
  message: string;
  lastVerified?: string | null;
}) {
  return (
    <div className="px-3 py-8 text-center">
      <p className="text-sm text-muted">{message}</p>
      {lastVerified ? (
        <p className="mt-1 text-xs text-muted/70">
          Last updated {lastVerified}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Spoiler mode, rendered above the checklist. Filtering and search live in the
 * sticky header, where they stay reachable while scrolling a long list.
 */
export function TrackerControls() {
  const { settings, setSetting } = useProgress();

  return (
    <div className="mb-4 space-y-2">
      <PlaythroughSwitcher />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-line bg-surface px-3 py-2.5">
        <Switch
          checked={settings.spoilers}
          onChange={(value) => setSetting({ spoilers: value })}
          label="Spoiler-free mode"
          hint="Hides unchecked mission names until you reveal them"
        />
      </div>
    </div>
  );
}

function Switch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="row-tap flex cursor-pointer items-center gap-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        style={{ accentColor: "var(--accent)" }}
        className="size-4 cursor-pointer"
      />
      <span>
        <span className="block text-sm leading-tight">{label}</span>
        <span className="block text-[11px] leading-tight text-muted">
          {hint}
        </span>
      </span>
    </label>
  );
}
