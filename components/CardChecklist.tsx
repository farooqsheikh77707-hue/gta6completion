"use client";

import { useMemo, useState } from "react";

import { useProgress } from "@/components/ProgressProvider";
import { useCardProgress } from "@/components/useCardProgress";
import {
  accessLabel,
  agreementBlurb,
  agreementLabel,
  cardAvailability,
  cardLocation,
  cardNote,
  isMissable,
  setEffort,
  sortAccess,
} from "@/lib/cards";
import { cardKey, countFound, orphanedKeys } from "@/lib/card-progress";
import type { Card, CardGuide, CardSet } from "@/lib/types";

/**
 * The checklist for one set: every card, where it is, and a box to tick.
 *
 * Built as a list of rows rather than a table, which is the opposite of the
 * decision taken for the eighteen-set summary table. The reason is the
 * content: a set row is four short values and fits four columns, while a card
 * row carries a sentence of directions that runs to ninety characters. Four
 * columns of that reflow into an unreadable column of single words on a phone,
 * and the fix last time was to write the mobile version separately. Here the
 * list is the right shape at both sizes, so there is one of it.
 *
 * Three things this component is careful about:
 *
 *  - Spoilers. One card's location names a mission flagged as a spoiler, so
 *    the text comes from `cardLocation` and not from the card directly.
 *  - Agreement, not truth. A location backed by one guide is labelled as such
 *    on the row, not buried behind a tap, because that is the fact a player
 *    needs before driving across the map.
 *  - Storage. Ticks are saved per browser and are not in the progress export
 *    yet, which the footer says plainly instead of letting someone discover it
 *    when they switch device.
 */

type Sort = "default" | "region" | "value";

const AGREEMENT_FILTERS = [
  { id: "all", label: "All" },
  { id: "solid", label: "2+ guides agree" },
  { id: "thin", label: "1 guide only" },
  { id: "conflict", label: "Guides disagree" },
] as const;

type AgreementFilter = (typeof AGREEMENT_FILTERS)[number]["id"];

export function CardChecklist({
  set,
  guides,
  defaultAvailability,
}: {
  set: CardSet;
  guides: readonly CardGuide[];
  defaultAvailability: string;
}) {
  const { settings } = useProgress();
  const { progress, ready, canSave, toggle, setMany } = useCardProgress();

  const [hideFound, setHideFound] = useState(false);
  const [sort, setSort] = useState<Sort>("default");
  const [agreement, setAgreement] = useState<AgreementFilter>("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  // `settings.spoilers` is the protection, so visible is its opposite.
  const spoilersVisible = !settings.spoilers;

  const guidesById = useMemo(
    () => new Map(guides.map((guide) => [guide.id, guide])),
    [guides],
  );

  const keys = useMemo(
    () => set.cards.map((card) => cardKey(set.slug, card.slug)),
    [set],
  );

  const found = countFound(progress, keys);
  const effort = useMemo(() => setEffort(set), [set]);

  const orphans = useMemo(
    () => orphanedKeys(progress, keys).length,
    [progress, keys],
  );

  const rows = useMemo(() => {
    let list = set.cards.map((card) => ({
      card,
      key: cardKey(set.slug, card.slug),
    }));

    if (agreement === "solid") {
      list = list.filter(
        ({ card }) =>
          card.agreement === "three-plus" || card.agreement === "two",
      );
    } else if (agreement === "thin") {
      list = list.filter(({ card }) => card.agreement === "one");
    } else if (agreement === "conflict") {
      list = list.filter(({ card }) => card.agreement === "conflict");
    }

    if (sort === "region") {
      list = [...list].sort(
        (a, b) =>
          a.card.region.localeCompare(b.card.region) ||
          a.card.name.localeCompare(b.card.name),
      );
    } else if (sort === "value") {
      // Cards with no published price go last rather than being treated as
      // worth nothing.
      list = [...list].sort((a, b) => {
        const left = a.card.sellPrice;
        const right = b.card.sellPrice;
        if (left === null && right === null) {
          return a.card.name.localeCompare(b.card.name);
        }
        if (left === null) return 1;
        if (right === null) return -1;
        return right - left;
      });
    }

    return list;
  }, [set, agreement, sort]);

  const visible = hideFound
    ? rows.filter(({ key }) => !progress.found.includes(key))
    : rows;

  const percent = set.cards.length === 0 ? 0 : Math.round((found / set.cards.length) * 100);

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-section font-bold tracking-tight">
            All {set.cards.length} cards in this set
          </h2>
          <p className="mt-1 text-sm text-muted">
            {effort.agreement["three-plus"]} backed by three or more guides,{" "}
            {effort.agreement.two} by two, {effort.agreement.one} by one
            {effort.agreement.conflict > 0
              ? `, and ${effort.agreement.conflict} where guides disagree`
              : ""}
            .
          </p>
        </div>

        {/* Suppressed until storage has been read, so the count does not
            start at zero and jump. */}
        <p
          className="text-sm text-muted tabular-nums"
          aria-live="polite"
        >
          {ready ? (
            <>
              <span className="font-semibold text-ink">{found}</span> of{" "}
              {set.cards.length} found
              {found > 0 ? ` · ${percent}%` : ""}
            </>
          ) : (
            <span className="opacity-0">loading</span>
          )}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Toggle
          pressed={hideFound}
          onClick={() => setHideFound((on) => !on)}
          label="Hide found"
        />
        <Toggle
          pressed={sort === "region"}
          onClick={() => setSort((s) => (s === "region" ? "default" : "region"))}
          label="Group by area"
        />
        <Toggle
          pressed={sort === "value"}
          onClick={() => setSort((s) => (s === "value" ? "default" : "value"))}
          label="Dearest first"
        />

        <span className="mx-1 hidden h-5 w-px bg-line sm:block" />

        {AGREEMENT_FILTERS.map((filter) => (
          <Toggle
            key={filter.id}
            pressed={agreement === filter.id}
            onClick={() => setAgreement(filter.id)}
            label={filter.label}
          />
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
        <button
          type="button"
          onClick={() => setMany(keys, true)}
          className="underline hover:text-ink"
        >
          Tick all {set.cards.length}
        </button>
        <button
          type="button"
          onClick={() => setMany(keys, false)}
          className="underline hover:text-ink"
        >
          Clear this set
        </button>
      </div>

      {visible.length === 0 ? (
        <p className="mt-4 rounded-card border border-line bg-surface-2 p-4 text-sm text-muted">
          {hideFound && found === set.cards.length
            ? "Every card in this set is ticked."
            : "No cards match those filters."}
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {visible.map(({ card, key }) => (
            <CardRow
              key={key}
              card={card}
              storageKey={key}
              checked={progress.found.includes(key)}
              onToggle={() => toggle(key)}
              expanded={expanded === key}
              onExpand={() =>
                setExpanded((current) => (current === key ? null : key))
              }
              spoilersVisible={spoilersVisible}
              guidesById={guidesById}
              defaultAvailability={defaultAvailability}
            />
          ))}
        </ul>
      )}

      <div className="mt-4 space-y-2 text-xs text-muted">
        {!canSave ? (
          <p className="rounded-card border border-line-strong bg-surface-2 p-3">
            This browser will not let the page save anything, so your ticks will
            be gone when you close the tab. Everything else on the page works
            as normal.
          </p>
        ) : null}

        {orphans > 0 ? (
          <p className="rounded-card border border-line-strong bg-surface-2 p-3">
            {orphans} saved {orphans === 1 ? "tick does" : "ticks do"} not match
            any card in this set any more, probably because a card was renamed.
            Nothing has been deleted.
          </p>
        ) : null}

        {/* Said here rather than discovered on a second device. */}
        <p>
          Ticks are kept in this browser only. They are separate from your 100%
          tracker and are not yet included in its export, so moving browsers
          will not bring them across.
        </p>
      </div>
    </section>
  );
}

function CardRow({
  card,
  storageKey,
  checked,
  onToggle,
  expanded,
  onExpand,
  spoilersVisible,
  guidesById,
  defaultAvailability,
}: {
  card: Card;
  storageKey: string;
  checked: boolean;
  onToggle: () => void;
  expanded: boolean;
  onExpand: () => void;
  spoilersVisible: boolean;
  guidesById: Map<string, CardGuide>;
  defaultAvailability: string;
}) {
  const location = cardLocation(card, spoilersVisible);
  const note = cardNote(card, spoilersVisible);
  const availability = cardAvailability(card, spoilersVisible);
  const missable = isMissable(card);
  const detailId = `detail-${storageKey.replace(/\//g, "-")}`;

  return (
    <li
      id={card.slug}
      className={`rounded-card border bg-surface p-3 transition-colors ${
        checked ? "border-accent/40 bg-surface-2" : "border-line"
      }`}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]"
          aria-label={`Found ${card.name}${
            card.variant === "Standard" ? "" : ` (${card.variant})`
          }`}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            {card.menuOrder !== null ? (
              <span className="text-xs tabular-nums text-muted">
                #{card.menuOrder}
              </span>
            ) : null}
            <span
              className={`font-medium ${checked ? "text-muted line-through" : "text-ink"}`}
            >
              {card.name}
            </span>
            {card.variant !== "Standard" ? (
              <span className="rounded border border-line px-1.5 text-[11px] text-muted">
                {card.variant}
              </span>
            ) : null}
            {card.sellPrice !== null ? (
              <span className="text-xs tabular-nums text-accent-2">
                ${card.sellPrice.toLocaleString("en-GB")}
              </span>
            ) : null}
          </div>

          <p className="mt-1 text-sm text-muted">
            <span className="text-ink">{card.region}</span> — {location}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <AgreementTag agreement={card.agreement} />
            {missable ? (
              <Tag tone="warn">Can be missed</Tag>
            ) : null}
            {card.safeCode !== null ? (
              <Tag tone="plain">Safe code {card.safeCode}</Tag>
            ) : null}
            {sortAccess(card.access)
              .filter((tag) => tag !== "time_limited")
              .map((tag) => (
                <Tag key={tag} tone="plain">
                  {accessLabel(tag)}
                </Tag>
              ))}
            {card.spawns.length > 1 ? (
              <Tag tone="plain">{card.spawns.length} spots</Tag>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onExpand}
            aria-expanded={expanded}
            aria-controls={detailId}
            className="mt-2 text-xs text-accent underline hover:text-ink"
          >
            {expanded ? "Hide details" : "Details and sources"}
          </button>

          {expanded ? (
            <div id={detailId} className="mt-2 space-y-2 border-t border-line pt-2 text-xs">
              <p className="text-muted">{agreementBlurb(card.agreement)}</p>

              {note ? (
                <p className="text-muted">
                  <span className="font-semibold text-ink">Note: </span>
                  {note}
                </p>
              ) : null}

              {card.spawns.length > 1 ? (
                <div>
                  <p className="font-semibold text-ink">Reported spots</p>
                  <ul className="mt-1 space-y-0.5 text-muted">
                    {card.spawns.map((spawn) => (
                      <li key={spawn.no}>
                        {spawn.kind === "primary" ? "Main: " : "Also: "}
                        {spoilersVisible
                          ? spawn.location
                          : (spawn.safeLocation ?? spawn.location)}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <p className="text-muted">
                <span className="font-semibold text-ink">When: </span>
                {availability ?? defaultAvailability}
              </p>

              {card.priceNote !== null ? (
                <p className="text-muted">
                  <span className="font-semibold text-ink">Price: </span>
                  {card.priceNote}
                </p>
              ) : null}

              <p className="text-muted">
                <span className="font-semibold text-ink">Checked against: </span>
                {card.guides
                  .map((id) => guidesById.get(id)?.label ?? id)
                  .join(", ")}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
}

function AgreementTag({ agreement }: { agreement: Card["agreement"] }) {
  const tone =
    agreement === "conflict"
      ? "warn"
      : agreement === "one"
        ? "thin"
        : "good";

  return <Tag tone={tone}>{agreementLabel(agreement)}</Tag>;
}

/**
 * A label where the words carry the meaning and colour only reinforces it.
 *
 * "1 guide only" says what it is in a greyscale screenshot and to someone who
 * cannot distinguish the border colours, which is the rule the rest of the
 * site follows.
 */
function Tag({
  tone,
  children,
}: {
  tone: "good" | "thin" | "warn" | "plain";
  children: React.ReactNode;
}) {
  const className =
    tone === "good"
      ? "border-line-strong text-ink"
      : tone === "thin"
        ? "border-line text-muted"
        : tone === "warn"
          ? "border-accent/60 text-accent"
          : "border-line text-muted";

  return (
    <span
      className={`inline-flex rounded border px-1.5 py-0.5 text-[11px] whitespace-nowrap ${className}`}
    >
      {children}
    </span>
  );
}

function Toggle({
  pressed,
  onClick,
  label,
}: {
  pressed: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`rounded-card border px-3 py-1.5 text-sm transition-colors ${
        pressed
          ? "border-accent bg-accent/10 text-ink"
          : "border-line text-muted hover:border-line-strong hover:text-ink"
      }`}
    >
      {label}
    </button>
  );
}
