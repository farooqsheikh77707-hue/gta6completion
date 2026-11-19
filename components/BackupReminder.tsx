"use client";

import { useState } from "react";

import { useProgress } from "@/components/ProgressProvider";
import { backupThreshold, BACKUP_REMINDER_KEY } from "@/lib/progress";

/**
 * Prompts for a backup after 25 checked items, then every 50 (75, 125, ...).
 *
 * The dismissal is kept under its own localStorage key rather than in the
 * Progress record, so nudging someone never needs a storage-schema migration
 * and never shows up in an export file.
 */
function readDismissed(): number {
  try {
    const raw = window.localStorage.getItem(BACKUP_REMINDER_KEY);
    const parsed = raw === null ? 0 : Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

export function BackupReminder({
  contentVersion,
}: {
  contentVersion: number;
}) {
  const { ready, checkedCount, exportNow } = useProgress();

  // Read once. The server and the first client render both produce null (the
  // provider is not ready yet), so there is nothing to mismatch.
  const [dismissedAt, setDismissedAt] = useState(() =>
    typeof window === "undefined" ? 0 : readDismissed(),
  );

  const threshold = ready ? backupThreshold(checkedCount) : null;
  if (threshold === null || threshold <= dismissedAt) return null;

  function dismiss() {
    setDismissedAt(threshold as number);
    try {
      window.localStorage.setItem(BACKUP_REMINDER_KEY, String(threshold));
    } catch {
      // If the dismissal cannot be remembered, the banner is the lesser evil.
    }
  }

  return (
    <div
      role="status"
      className="mb-4 rounded-lg border border-warn/40 bg-warn/10 p-3"
    >
      <p className="text-sm text-warn">
        You&rsquo;ve checked off {checkedCount} items. They live only in this
        browser — clearing your browser data would wipe them.
      </p>

      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            exportNow(contentVersion);
            dismiss();
          }}
          className="row-tap rounded bg-warn px-3 text-sm font-semibold text-bg transition-opacity hover:opacity-90"
        >
          Export a backup
        </button>
        <button
          type="button"
          onClick={dismiss}
          className="row-tap rounded border border-line px-3 text-sm text-muted transition-colors hover:text-ink"
        >
          Not now
        </button>
      </div>
    </div>
  );
}
