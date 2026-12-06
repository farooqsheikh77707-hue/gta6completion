"use client";

import { useState } from "react";

import { useProgress } from "@/components/ProgressProvider";
import { track } from "@/lib/analytics";
import { cx } from "@/lib/cx";
import { fill, ui } from "@/lib/ui";

/**
 * Switching, naming, archiving and resetting playthroughs.
 *
 * A second playthrough is a different set of answers to the same questions,
 * not more progress on the first, so nothing here can move progress between
 * them — the data layer has no operation that would.
 *
 * Collapsed until there is more than one, because a player with a single
 * playthrough does not need to think about the concept at all.
 */
export function PlaythroughSwitcher() {
  const {
    playthroughs,
    activePlaythroughId,
    addPlaythrough,
    switchTo,
    rename,
    setArchived,
    resetOne,
    ready,
  } = useProgress();

  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirmReset, setConfirmReset] = useState<string | null>(null);

  const live = playthroughs.filter((entry) => !entry.archived);
  const archived = playthroughs.filter((entry) => entry.archived);
  const active = playthroughs.find((entry) => entry.id === activePlaythroughId);

  // Until storage has been read, the single default playthrough is a
  // placeholder — showing switcher controls over it would be misleading.
  if (!ready) return null;

  const commitRename = (id: string) => {
    if (draft.trim() !== "") rename(id, draft);
    setRenaming(null);
    setDraft("");
  };

  return (
    <section className="rounded-lg border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-[11px] text-muted/70 uppercase">
            {ui.playthrough.heading}
          </p>
          <p className="truncate text-sm font-medium">
            {active?.name ?? "—"}
            {playthroughs.length > 1 ? (
              <span className="ml-1.5 text-xs font-normal text-muted">
                {/* "en curso" and "en archivo" rather than "activas" and
                    "archivadas": both are invariant, so neither needs a
                    singular form for the one-playthrough case. */}
                {fill(ui.playthrough.activeCount, {
                  count: String(live.length),
                })}
                {archived.length > 0
                  ? fill(ui.playthrough.archivedCount, {
                      count: String(archived.length),
                    })
                  : ""}
              </span>
            ) : null}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="row-tap shrink-0 rounded border border-line px-3 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          {open
            ? ui.playthrough.done
            : playthroughs.length > 1
              ? ui.playthrough.switch
              : ui.playthrough.manage}
        </button>
      </div>

      {open ? (
        <div className="border-t border-line px-3 py-2.5">
          <p className="text-xs text-muted">{ui.playthrough.blurb}</p>

          <ul className="mt-2 space-y-1.5">
            {[...live, ...archived].map((entry) => {
              const isActive = entry.id === activePlaythroughId;
              const checkedCount = entry.checked.length;

              return (
                <li
                  key={entry.id}
                  className={cx(
                    "rounded border px-2.5 py-2",
                    isActive
                      ? "border-accent/50 bg-accent/5"
                      : "border-line bg-surface-2/30",
                  )}
                >
                  {renaming === entry.id ? (
                    <div className="flex items-center gap-2">
                      <label className="min-w-0 flex-1">
                        <span className="sr-only">
                          {fill(ui.playthrough.newName, { name: entry.name })}
                        </span>
                        <input
                          autoFocus
                          value={draft}
                          maxLength={60}
                          onChange={(event) => setDraft(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") commitRename(entry.id);
                            if (event.key === "Escape") setRenaming(null);
                          }}
                          className="w-full rounded border border-line bg-surface px-2 py-1 text-[16px] outline-none focus:border-accent/60"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => commitRename(entry.id)}
                        className="row-tap shrink-0 rounded border border-line px-2 text-xs hover:bg-surface"
                      >
                        {ui.playthrough.save}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                        <span className="text-sm font-medium">
                          {entry.name}
                          {entry.archived ? (
                            <span className="ml-1.5 text-xs font-normal text-muted">
                              {ui.playthrough.archivedTag}
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-muted">
                          {fill(ui.playthrough.ticked, {
                            count: String(checkedCount),
                          })}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {!isActive ? (
                          <Action
                            onClick={() => {
                              switchTo(entry.id);
                              track("playthrough_switched");
                            }}
                          >
                            {ui.playthrough.switchTo}
                          </Action>
                        ) : null}

                        <Action
                          onClick={() => {
                            setRenaming(entry.id);
                            setDraft(entry.name);
                          }}
                        >
                          {ui.playthrough.rename}
                        </Action>

                        <Action
                          onClick={() => setArchived(entry.id, !entry.archived)}
                          disabled={
                            !entry.archived && live.length <= 1
                          }
                          title={
                            !entry.archived && live.length <= 1
                              ? ui.playthrough.cannotArchive
                              : undefined
                          }
                        >
                          {entry.archived
                            ? ui.playthrough.unarchive
                            : ui.playthrough.archive}
                        </Action>

                        {confirmReset === entry.id ? (
                          <>
                            <Action
                              danger
                              onClick={() => {
                                resetOne(entry.id);
                                setConfirmReset(null);
                              }}
                            >
                              {fill(ui.playthrough.confirmClear, {
                                count: String(checkedCount),
                              })}
                            </Action>
                            <Action onClick={() => setConfirmReset(null)}>
                              {ui.playthrough.cancel}
                            </Action>
                          </>
                        ) : (
                          <Action
                            danger
                            onClick={() => setConfirmReset(entry.id)}
                            disabled={checkedCount === 0}
                          >
                            {ui.playthrough.reset}
                          </Action>
                        )}
                      </div>

                      {confirmReset === entry.id ? (
                        <p className="mt-1.5 text-xs text-muted">
                          {/* Split around the name so it keeps its emphasis;
                              Spanish puts the name last, so the sentence
                              cannot be one template with a placeholder. */}
                          {checkedCount === 1
                            ? ui.playthrough.resetLeadOne
                            : fill(ui.playthrough.resetLeadMany, {
                                count: String(checkedCount),
                              })}
                          <strong className="text-ink">{entry.name}</strong>
                          {ui.playthrough.resetTail}
                        </p>
                      ) : null}
                    </>
                  )}
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            onClick={() => {
              const id = addPlaythrough();
              setRenaming(id);
              setDraft("");
            }}
            className="row-tap mt-2.5 w-full rounded border border-dashed border-line px-3 text-xs text-muted transition-colors hover:border-accent/50 hover:text-ink"
          >
            {ui.playthrough.add}
          </button>

          <p className="mt-2 text-xs text-muted/70">
            {ui.playthrough.archiveNote}
          </p>
        </div>
      ) : null}
    </section>
  );
}

function Action({
  children,
  onClick,
  danger = false,
  disabled = false,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={cx(
        "row-tap rounded border px-2 text-xs transition-colors disabled:opacity-40",
        danger
          ? "border-danger/40 text-danger hover:bg-danger/10"
          : "border-line text-muted hover:bg-surface hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
