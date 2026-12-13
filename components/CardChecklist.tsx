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
import { formatCount } from "@/lib/locale";
import { fill, ui } from "@/lib/ui";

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
  { id: "all", label: ui.cards.all },
  // "2+" has no agreement level of its own -- agreementLabel("two") means
  // exactly two -- so it carries its own string. The other two ARE the
  // agreement levels, so they read from there rather than being a third copy
  // of wording the whole site depends on.
  { id: "solid", label: ui.cards.filterSolid },
  { id: "thin", label: agreementLabel("one") },
  { id: "conflict", label: agreementLabel("conflict") },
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
          <h2 className="text-section">
            Las {set.cards.length} cartas de este set
          </h2>
          <p className="mt-1 text-sm text-muted">
            {effort.agreement["three-plus"]} respaldadas por tres guías o más,{" "}
            {effort.agreement.two} por dos
            {effort.agreement.conflict > 0
              ? `, ${effort.agreement.one} por una y ${effort.agreement.conflict} en las que las guías no coinciden`
              : ` y ${effort.agreement.one} por una`}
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
              <span className="font-semibold text-ink">{found}</span> de{" "}
              {set.cards.length} encontradas
              {found > 0 ? ` · ${percent}%` : ""}
            </>
          ) : (
            <span className="opacity-0">{ui.cards.grid.loading}</span>
          )}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Toggle
          pressed={hideFound}
          onClick={() => setHideFound((on) => !on)}
          label={ui.cards.hideFound}
        />
        <Toggle
          pressed={sort === "region"}
          onClick={() => setSort((s) => (s === "region" ? "default" : "region"))}
          label={ui.cards.groupByArea}
        />
        <Toggle
          pressed={sort === "value"}
          onClick={() => setSort((s) => (s === "value" ? "default" : "value"))}
          label={ui.cards.dearestFirst}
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
          {fill(ui.ticks.tickAll, { count: formatCount(set.cards.length) })}
        </button>
        <button
          type="button"
          onClick={() => setMany(keys, false)}
          className="underline hover:text-ink"
        >
          {ui.cards.clearSet}
        </button>
      </div>

      {visible.length === 0 ? (
        <p className="mt-4 rounded-card border border-line bg-surface-2 p-4 text-sm text-muted">
          {hideFound && found === set.cards.length
            ? ui.cards.allTicked
            : ui.cards.noMatch}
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
            {ui.ticks.noStorage}
          </p>
        ) : null}

        {orphans > 0 ? (
          <p className="rounded-card border border-line-strong bg-surface-2 p-3">
            {orphans === 1
              ? ui.cards.orphanOne
              : fill(ui.cards.orphanMany, { count: String(orphans) })}
          </p>
        ) : null}

        {/* Said here rather than discovered on a second device. */}
        <p>{ui.ticks.localOnly}</p>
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
          aria-label={`Encontrada: ${card.name}${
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
            <span className="text-ink">{card.region}</span>: {location}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <AgreementTag agreement={card.agreement} />
            {missable ? (
              <Tag tone="warn">{ui.cards.canBeMissed}</Tag>
            ) : null}
            {card.safeCode !== null ? (
              <Tag tone="plain">
                {fill(ui.cards.safeCode, { code: String(card.safeCode) })}
              </Tag>
            ) : null}
            {sortAccess(card.access)
              .filter((tag) => tag !== "time_limited")
              .map((tag) => (
                <Tag key={tag} tone="plain">
                  {accessLabel(tag)}
                </Tag>
              ))}
            {card.spawns.length > 1 ? (
              <Tag tone="plain">{card.spawns.length} sitios</Tag>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onExpand}
            aria-expanded={expanded}
            aria-controls={detailId}
            className="mt-2 text-xs text-accent underline hover:text-ink"
          >
            {expanded ? ui.cards.hideDetails : ui.cards.detailsAndSources}
          </button>

          {expanded ? (
            <div id={detailId} className="mt-2 space-y-2 border-t border-line pt-2 text-xs">
              <p className="text-muted">{agreementBlurb(card.agreement)}</p>

              {note ? (
                <p className="text-muted">
                  <span className="font-semibold text-ink">
                    {ui.cards.note}{" "}
                  </span>
                  {note}
                </p>
              ) : null}

              {card.spawns.length > 1 ? (
                <div>
                  <p className="font-semibold text-ink">
                    {ui.cards.reportedSpots}
                  </p>
                  <ul className="mt-1 space-y-0.5 text-muted">
                    {card.spawns.map((spawn) => (
                      <li key={spawn.no}>
                        {/* One pair of words for both places that print
                            them: this said "Also:" while the missable page
                            said "Backup:" for the same thing. */}
                        {spawn.kind === "primary"
                          ? `${ui.cards.spawnPrimary} `
                          : `${ui.cards.spawnAlternate} `}
                        {spoilersVisible
                          ? spawn.location
                          : (spawn.safeLocation ?? spawn.location)}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <p className="text-muted">
                <span className="font-semibold text-ink">
                  {ui.cards.when}{" "}
                </span>
                {availability ?? defaultAvailability}
              </p>

              {card.priceNote !== null ? (
                <p className="text-muted">
                  <span className="font-semibold text-ink">
                    {ui.cards.price}{" "}
                  </span>
                  {card.priceNote}
                </p>
              ) : null}

              <p className="text-muted">
                <span className="font-semibold text-ink">
                  {ui.cards.checkedAgainst}{" "}
                </span>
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
