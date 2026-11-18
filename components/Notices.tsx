"use client";

import { useProgress } from "@/components/ProgressProvider";

/**
 * A 5-second Undo after each check. Fat-finger taps are common when the phone
 * is in one hand and the pad is in the other.
 */
export function UndoToast() {
  const { undo, undoLast, dismissUndo } = useProgress();

  if (!undo) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-md items-center gap-3 rounded-lg border border-line bg-surface-2 px-3 py-2 shadow-lg"
    >
      <span className="min-w-0 flex-1 truncate text-sm">
        <span className="text-muted">
          {undo.nowChecked ? "Checked" : "Unchecked"}:{" "}
        </span>
        {undo.label}
      </span>

      <button
        type="button"
        onClick={undoLast}
        className="row-tap shrink-0 rounded border border-accent/50 px-3 text-sm font-semibold text-accent transition-colors hover:bg-accent/10"
      >
        Undo
      </button>

      <button
        type="button"
        onClick={dismissUndo}
        aria-label="Dismiss"
        className="row-tap w-8 shrink-0 text-muted transition-colors hover:text-ink"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

/**
 * Quiet, non-blocking notice when the browser will not let us save. The page
 * keeps working; the user just knows their ticks will not survive a reload.
 */
export function StorageBanner() {
  const { canPersist, ready } = useProgress();

  if (!ready || canPersist) return null;

  return (
    <div
      role="status"
      className="border-b border-warn/40 bg-warn/10 px-4 py-2 text-center text-sm text-warn"
    >
      Progress can&rsquo;t be saved in this browser — private mode or full
      storage. You can still tick things off, but they won&rsquo;t survive a
      reload.
    </div>
  );
}
