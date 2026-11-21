"use client";

import { useState } from "react";

import { useProgress } from "@/components/ProgressProvider";
import { track } from "@/lib/analytics";
import { cx } from "@/lib/cx";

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
          <p className="text-[11px] text-muted/70 uppercase">Playthrough</p>
          <p className="truncate text-sm font-medium">
            {active?.name ?? "—"}
            {playthroughs.length > 1 ? (
              <span className="ml-1.5 text-xs font-normal text-muted">
                {live.length} active
                {archived.length > 0 ? `, ${archived.length} archived` : ""}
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
          {open ? "Done" : playthroughs.length > 1 ? "Switch" : "Manage"}
        </button>
      </div>

      {open ? (
        <div className="border-t border-line px-3 py-2.5">
          <p className="text-xs text-muted">
            Each playthrough keeps its own progress. They are never merged, and
            switching never changes what is in the other one.
          </p>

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
                          New name for {entry.name}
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
                        Save
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                        <span className="text-sm font-medium">
                          {entry.name}
                          {entry.archived ? (
                            <span className="ml-1.5 text-xs font-normal text-muted">
                              archived
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-muted">
                          {checkedCount} ticked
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
                            Switch to this
                          </Action>
                        ) : null}

                        <Action
                          onClick={() => {
                            setRenaming(entry.id);
                            setDraft(entry.name);
                          }}
                        >
                          Rename
                        </Action>

                        <Action
                          onClick={() => setArchived(entry.id, !entry.archived)}
                          disabled={
                            !entry.archived && live.length <= 1
                          }
                          title={
                            !entry.archived && live.length <= 1
                              ? "You cannot archive your only playthrough."
                              : undefined
                          }
                        >
                          {entry.archived ? "Unarchive" : "Archive"}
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
                              Yes, clear {checkedCount}
                            </Action>
                            <Action onClick={() => setConfirmReset(null)}>
                              Cancel
                            </Action>
                          </>
                        ) : (
                          <Action
                            danger
                            onClick={() => setConfirmReset(entry.id)}
                            disabled={checkedCount === 0}
                          >
                            Reset
                          </Action>
                        )}
                      </div>

                      {confirmReset === entry.id ? (
                        <p className="mt-1.5 text-xs text-muted">
                          This clears {checkedCount} ticked{" "}
                          {checkedCount === 1 ? "item" : "items"} in{" "}
                          <strong className="text-ink">{entry.name}</strong>{" "}
                          only. A backup is taken first, and the other
                          playthroughs are untouched.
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
            + Start another playthrough
          </button>

          <p className="mt-2 text-xs text-muted/70">
            Archiving keeps a playthrough and its progress; it just moves it out
            of the way. Nothing here is ever deleted.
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
