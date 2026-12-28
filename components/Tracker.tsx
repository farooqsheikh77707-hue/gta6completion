"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { itemLabel, nameInSentence } from "@/lib/item-label";
import { displayName } from "@/lib/display-name";

import { Badge } from "@/components/Badge";
import Link from "next/link";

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
import { cataloguePath, collectiblePath, PATHS } from "@/lib/paths";
import { isDisputed } from "@/lib/types";
import type { TrackedGroup } from "@/lib/types";
import { fill, ui } from "@/lib/ui";

/**
 * The checklist itself.
 *
 * `allGroups` is a slim, site-wide projection so the overall percentage is the
 * same number on every page. `displayGroups` is the full content for this page
 * only, which keeps per-page JS down.
 */
/**
 * `disputed` is the brief's "Disputed/Provisional" filter, narrowed.
 *
 * It started as "disputed or unconfirmed" and that was useless: every one of
 * the 207 active items is `community-reported`, because nothing has been
 * confirmed in game, so the option would have matched everything and
 * filtered nothing. A control that appears to do something and does not is
 * worse than no control.
 *
 * What actually separates items is whether their sources contradict each
 * other, which 49 of the 207 do. That is the thing a completionist wants to
 * see before trusting a count, so it is what the filter finds.
 *
 * Offered only on pages that contain such an item, which is what the brief's
 * "where applicable" has to mean in practice.
 */
export type ItemFilter = "all" | "remaining" | "completed" | "disputed";

/** Sources contradict each other, or the item is flagged outright. */
function sourcesDisagree(item: TrackedGroup["items"][number]): boolean {
  return (
    isDisputed(item.verification.status) ||
    (item.evidence?.conflicts.length ?? 0) > 0
  );
}

export function Tracker({
  allGroups,
  displayGroups,
  lastVerified,
  // Not "Being mapped — check back": that promised a list we had no date
  // for, in the most valuable space on the page.
  collapseGroups = false,
  emptyMessage = ui.tracker.emptyDefault,
}: {
  allGroups: CompletionGroupInput[];
  displayGroups: TrackedGroup[];
  lastVerified?: string | null;
  /** Collapse each group behind a summary. The missions page wants this. */
  collapseGroups?: boolean;
  emptyMessage?: string;
}) {
  const { checked, ready, settings, setSetting, noteCategory } = useProgress();

  // "Remaining only" is the persisted hideCompleted preference; "completed" is
  // a transient view, so it is not written to storage.
  const [filter, setFilter] = useState<ItemFilter>(
    settings.hideCompleted ? "remaining" : "all",
  );
  const [search, setSearch] = useState("");

  const [character, setCharacter] = useState<string>("all");

  /** Characters actually present in what is on screen, so the filter never
   *  offers an option that would return nothing. */
  const characters = useMemo(() => {
    const found = new Set<string>();
    for (const group of displayGroups) {
      for (const item of group.items) {
        if (item.status === "active" && item.character) {
          found.add(item.character);
        }
      }
    }
    return [...found].sort();
  }, [displayGroups]);

  /** Whether anything on this page has sources that contradict each other. */
  const hasDisputed = useMemo(
    () =>
      displayGroups.some((group) =>
        group.items.some(
          (item) => item.status === "active" && sourcesDisagree(item),
        ),
      ),
    [displayGroups],
  );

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

  /*
   * Totals for the list actually on screen.
   *
   * `overall` covers the whole site, which is right for the percentage and
   * the badge, and wrong for the line underneath, which names what the page is
   * tracking. On the missions page that line reported sixteen Strangers and
   * Freaks strands as optional missions; on the activities page it reported
   * the ninety-one story missions as activities. Summed from the per-group
   * breakdown `overall` already carries, so nothing is recomputed.
   */
  const scoped = useMemo(() => {
    const shown = new Set(displayGroups.map((group) => group.id));
    const rows = overall.groups.filter((group) => shown.has(group.groupId));
    const sum = (pick: (row: GroupCompletion) => number) =>
      rows.reduce((total, row) => total + pick(row), 0);

    return {
      requiredCompleted: sum((row) => row.requiredCompleted),
      requiredTotal: sum((row) => row.requiredEffectiveTotal),
      optionalCompleted: sum((row) => row.optionalCompleted),
      optionalTotal: sum((row) => row.optionalEffectiveTotal),
      unclear: sum((row) => row.unclearCount),
    };
  }, [displayGroups, overall.groups]);

  return (
    <>
      <StickyHeader
        overall={overall}
        noun={trackedNoun(displayGroups)}
        activeGroup={displayGroups.length > 1 ? activeGroup : undefined}
        filter={filter}
        onFilterChange={changeFilter}
        hasDisputed={hasDisputed}
        character={character}
        onCharacterChange={setCharacter}
        characters={characters}
        search={search}
        onSearchChange={setSearch}
        scoped={scoped}
      />

      <div className="space-y-6">
        {displayGroups.map((group, groupIndex) => {
          const result = byId.get(group.id);
          if (!result) return null;

          const active = group.items.filter(
            (item) => item.status === "active",
          );

          const visible = active.filter((item) => {
            const isChecked = checked.has(item.id);

            if (filter === "remaining" && isChecked) return false;
            if (filter === "completed" && !isChecked) return false;
            if (filter === "disputed" && !sourcesDisagree(item)) return false;

            // "unknown" is its own bucket rather than a silent exclusion:
            // two thirds of missions have no character recorded, and a
            // filter that hid them would misrepresent the data.
            if (character === "unknown" && item.character) return false;
            if (
              character !== "all" &&
              character !== "unknown" &&
              item.character !== character
            ) {
              return false;
            }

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

          /*
           * Collapsible where there are several large groups, which in
           * practice means the missions page: five chapters of twenty-odd
           * each meant scrolling past all of Chapter 1 to reach Chapter 3.
           * Native <details> so it works without JavaScript and keeps
           * keyboard behaviour for free. The first group opens, so the page
           * never looks empty, and a group the visitor is working through
           * stays open because the summary toggles it.
           */
          const collapsible = collapseGroups && displayGroups.length > 2;
          const Wrapper = collapsible ? "details" : "section";
          // <details> only toggles from a <summary>, so the header element
          // itself has to change, not just the wrapper.
          const Head = collapsible ? "summary" : "header";

          return (
            <Wrapper
              key={group.id}
              id={group.id}
              data-group-section={group.id}
              {...(collapsible ? { open: groupIndex === 0 } : {})}
              className="scroll-mt-32 overflow-hidden rounded-lg border border-line bg-surface"
            >
              <Head
                className={`border-b border-line px-3 py-2.5${
                  collapsible ? " cursor-pointer" : ""
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h2 className="flex items-center gap-2 text-base font-semibold">
                    <Icon
                      name={categoryIcon(group.slug)}
                      className="size-5 shrink-0 text-accent-2"
                    />
                    {displayName(group.name)}
                  </h2>
                  <GroupCounts group={group} result={result} />
                </div>

                {group.blurb ? (
                  <p className="mt-1 text-xs text-muted">{group.blurb}</p>
                ) : null}
              </Head>

              {/*
               * A chapter's preparation guide, where it has one, above its
               * mission list. This is the "is there anything I will regret
               * not doing before this ends" answer, and it is useless after
               * the fact — so it goes before the checklist, not after it.
               */}
              {group.guide.length > 0 ? (
                <div className="border-b border-line bg-surface-2/40 px-3 py-3">
                  <h3 className="text-sm font-semibold text-ink">
                    {beforeYouLeave(group)}
                  </h3>
                  <div className="mt-2 space-y-3">
                    {group.guide.map((section) => (
                      <div key={section.heading}>
                        <p className="text-xs font-semibold text-accent-2">
                          {section.heading}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-muted">
                          {section.body}
                        </p>
                        {section.conflict ? (
                          <p className="mt-1 border-l-2 border-disputed pl-2 text-[11px] text-muted">
                            <strong className="text-disputed">
                              {ui.tracker.worthKnowing}
                            </strong>{" "}
                            {section.conflict}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {active.length === 0 ? (
                <EmptyGroup
                  message={emptyMessage}
                  lastVerified={lastVerified}
                  href={categoryHref(group)}
                  hasGuide={group.guide.length > 0}
                  name={group.name}
                />
              ) : visible.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted">
                  {query !== ""
                    ? ui.tracker.noSearchMatch
                    : filter === "remaining"
                      ? ui.tracker.allChecked
                      : filter === "disputed"
                        ? ui.tracker.noConflicts
                        : ui.tracker.noneChecked}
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
                    {ui.tracker.removedSince}
                  </h3>
                  <ul className="mt-1">
                    {removedButChecked.map((item) => (
                      <RemovedItemRow key={item.id} item={item} />
                    ))}
                  </ul>
                </div>
              ) : null}
            </Wrapper>
          );
        })}
      </div>
    </>
  );
}

/** Overall % and the current category % stay visible while scrolling. */
function StickyHeader({
  overall,
  noun,
  activeGroup,
  filter,
  onFilterChange,
  hasDisputed,
  character,
  onCharacterChange,
  characters,
  search,
  onSearchChange,
  scoped,
}: {
  overall: ReturnType<typeof computeCompletion>;
  /** What is being tracked here: missions, collectibles, activities. */
  noun: string;
  /** Totals for the list on screen, so the noun and the numbers agree. */
  scoped: {
    requiredCompleted: number;
    requiredTotal: number;
    optionalCompleted: number;
    optionalTotal: number;
    unclear: number;
  };
  activeGroup?: GroupCompletion;
  filter: ItemFilter;
  onFilterChange: (next: ItemFilter) => void;
  /** Whether this page has anything the "disputed" option would find. */
  hasDisputed: boolean;
  character: string;
  onCharacterChange: (next: string) => void;
  characters: string[];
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
        <span className="w-[4.5rem] shrink-0 figure text-3xl leading-none font-bold">
          {overall.percent}%
        </span>

        <div className="min-w-0 flex-1">
          <div
            role="progressbar"
            aria-label={ui.tracker.ariaOverall}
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

          {/*
           * The noun follows whatever is being tracked, and the numbers are
           * now scoped to match it. Two counting bugs lived here.
           *
           * The ten missions whose classification is disputed were computed
           * and then never shown, so this line said 91 while the list below it
           * held 101 rows. Numbers that do not add up on a completion site
           * read as a broken site, and the reason — ten entries guides
           * disagree about — is more interesting than the arithmetic.
           *
           * And these figures were site-wide while the noun was page-scoped,
           * so the missions page reported sixteen Strangers and Freaks strands
           * as optional missions, and the activities page reported the
           * ninety-one story missions as activities. The percentage and the
           * badge above stay site-wide, which is what they are for.
           */}
          <p className="mt-1 truncate text-xs text-muted">
            {scoped.requiredTotal > 0
              ? fill(ui.tracker.counted, {
                  done: String(scoped.requiredCompleted),
                  total: String(scoped.requiredTotal),
                  noun,
                })
              : fill(ui.tracker.noneCount, { noun })}
            {scoped.unclear > 0 ? (
              <>
                {" · "}
                <span title={ui.tracker.unclearTitle}>
                  {fill(ui.tracker.disputedCount, {
                    count: String(scoped.unclear),
                  })}
                </span>
              </>
            ) : null}
            {scoped.optionalTotal > 0
              ? ` · ${fill(ui.tracker.optionalCount, {
                  done: String(scoped.optionalCompleted),
                  total: String(scoped.optionalTotal),
                })}`
              : null}
          </p>
        </div>

        <span className="shrink-0">
          <Badge
            tone={tone}
            title={
              overall.provisional
                ? overall.provisionalReasons.slice(0, 6).join("\n")
                : ui.tracker.allTotalsConfirmed
            }
          >
            {COMPLETION_LABEL_TEXT[overall.label]}
          </Badge>
        </span>
      </div>

      {activeGroup ? (
        <p className="mt-1.5 truncate text-xs text-muted">
          <span className="text-ink/80">{displayName(activeGroup.name)}</span>
          {": "}
          {`${activeGroup.requiredCompleted} ${ui.common.of} ${activeGroup.requiredEffectiveTotal} (${activeGroup.percent}%)`}
        </p>
      ) : null}

      <div className="mt-2 flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">{ui.tracker.searchLabel}</span>
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={ui.tracker.searchLabel}
            /* 16px keeps iOS Safari from zooming in on focus. */
            className="row-tap w-full rounded border border-line bg-surface px-2.5 text-[16px]"
          />
        </label>

        <label className="shrink-0">
          <span className="sr-only">{ui.tracker.filterLabel}</span>
          <select
            value={filter}
            onChange={(event) =>
              onFilterChange(event.target.value as ItemFilter)
            }
            className="row-tap rounded border border-line bg-surface px-2 text-sm"
          >
            <option value="all">{ui.tracker.showAll}</option>
            <option value="remaining">{ui.tracker.remainingOnly}</option>
            <option value="completed">{ui.tracker.completedOnly}</option>
            {hasDisputed ? (
              <option value="disputed">{ui.tracker.conflictsOnly}</option>
            ) : null}
          </select>
        </label>

        {/*
         * Only rendered where the data supports it. 35 of 101 missions have
         * a character recorded and 66 do not, so "Not recorded" is a real
         * option rather than a bucket we pretend is empty — filtering to
         * Jason must not quietly imply the other 66 are Lucia's.
         */}
        {characters.length > 0 ? (
          <label className="shrink-0">
            <span className="sr-only">{ui.tracker.characterLabel}</span>
            <select
              value={character}
              onChange={(event) => onCharacterChange(event.target.value)}
              className="row-tap rounded border border-line bg-surface px-2 text-sm capitalize"
            >
              <option value="all">{ui.tracker.anyCharacter}</option>
              {characters.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value="unknown">{ui.tracker.notRecorded}</option>
            </select>
          </label>
        ) : null}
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
        {optional ? `${ui.tracker.optional} ` : ""}
        {completed} {ui.common.of} {shownTotal}
        {totalIsAClaim ? ui.tracker.notAllMapped : ""}
      </span>

      {totalIsAClaim ? (
        <span className="block text-[11px] text-muted/80">
          {known === 0
            ? ui.tracker.totalSourcedNoneListed
            : fill(ui.tracker.percentCountsMapped, { known: String(known) })}
        </span>
      ) : null}

      {/*
       * "4 unclear if they count" said nothing useful: unclear about what,
       * counting toward what, and does it affect the number above it? It now
       * says what is actually true — those entries are held out of the
       * figure rather than silently folded into it.
       */}
      {result.unclearCount > 0 ? (
        <span className="block text-[11px] text-warn/90">
          {fill(ui.tracker.unclearMore, {
            count: String(result.unclearCount),
          })}
        </span>
      ) : null}
    </div>
  );
}

/**
 * What the tracker is counting, for the progress line.
 *
 * A missions page saying "known required items" reads as though it were the
 * official 100% checklist, which it is not — and they are missions, not
 * items. Where a page tracks one kind of thing, the line says so; where it
 * mixes kinds, "entries" is the honest fallback.
 */
function trackedNoun(groups: readonly TrackedGroup[]): string {
  const kinds = new Set(groups.map((group) => group.kind));
  if (kinds.size !== 1) return ui.tracker.noun.entries;

  switch ([...kinds][0]) {
    case "chapter":
      return ui.tracker.noun.missions;
    case "collectible":
      return ui.tracker.noun.collectibles;
    case "activity":
      return ui.tracker.noun.activities;
    case "catalogue":
      return ui.tracker.noun.entries;
    default:
      return ui.tracker.noun.entries;
  }
}

/**
 * The heading over a group's preparation guide.
 *
 * A chapter reads "Antes de dejar atrás el capítulo 3": the part before the
 * colon, with "capítulo" lower-cased because it sits mid-sentence. Any other
 * group is named as it reads in a sentence.
 */
function beforeYouLeave(group: TrackedGroup): string {
  const head = group.name.split(":")[0];
  if (group.kind === "chapter") {
    return `Antes de dejar atrás el ${head.charAt(0).toLowerCase()}${head.slice(1)}`;
  }
  return `Antes de dejar atrás ${nameInSentence(head)}`;
}

/**
 * The category's own page. Written out rather than pluralising `kind`, which
 * would send "catalogue" to /catalogues/ and 404. Chapters have no page.
 */
function categoryHref(group: TrackedGroup): string | null {
  if (!group.slug) return null;

  switch (group.kind) {
    case "collectible":
      return collectiblePath(group.slug);
    case "activity":
      return PATHS.activities;
    case "catalogue":
      return cataloguePath(group.slug);
    case "chapter":
      return null;
  }
}

/**
 * What a category shows before anyone has listed its individual items.
 *
 * This used to read "Being mapped — check back" and nothing else, on every
 * collectible category, in the most valuable space on the page. It was a
 * promise we were not keeping and it told a player nothing.
 *
 * Now it sends them to whatever actually exists. Where the category has a
 * written guide — how to recognise the thing, how to collect it, what the
 * counter does — that is the useful destination, and it says so. Where there
 * is no guide either, it is honest about that rather than implying a list is
 * days away.
 */
function EmptyGroup({
  message,
  lastVerified,
  href,
  hasGuide,
  name,
}: {
  message: string;
  lastVerified?: string | null;
  href?: string | null;
  hasGuide?: boolean;
  name?: string;
}) {
  return (
    <div className="px-3 py-6 text-center">
      {hasGuide && href ? (
        <>
          <p className="text-sm text-ink">{ui.tracker.noFullListYet}</p>
          <p className="mt-1 text-sm text-muted">{ui.tracker.guideCovers}</p>
          <Link
            href={href}
            className="row-tap mt-3 inline-flex items-center rounded-card border border-line-strong px-3 text-sm font-medium text-accent hover:border-accent"
          >
            {/* Spanish needs "de {name}", so an empty name would leave a
                dangling preposition. Two phrasings rather than one with a
                blank in it. */}
            {name
              ? fill(ui.tracker.readGuide, { name: nameInSentence(name) })
              : ui.tracker.readGuideBare}
          </Link>
        </>
      ) : (
        <p className="text-sm text-muted">{message}</p>
      )}

      {lastVerified ? (
        <p className="mt-2 text-xs text-muted/70">
          {fill(ui.tracker.lastUpdated, { date: lastVerified })}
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
          label={ui.tracker.spoilerLabel}
          hint={ui.tracker.spoilerHint}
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
