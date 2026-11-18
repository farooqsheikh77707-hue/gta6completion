"use client";

import { useRef, useState } from "react";

import { useProgress } from "@/components/ProgressProvider";

/**
 * Export, import and reset.
 *
 * Every destructive action confirms first, and Replace states the before and
 * after counts so nobody loses 70 checked items by accident.
 */
export function DataPanel({ contentVersion }: { contentVersion: number }) {
  const {
    checkedCount,
    exportNow,
    readImportFile,
    importCandidate,
    cancelImport,
    commitImport,
    reset,
    ready,
  } = useProgress();

  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function onFileChosen(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    try {
      const result = await readImportFile(await file.text());
      if (!result.ok) setError(result.message);
    } catch {
      setError("That file could not be read. Try exporting a fresh backup.");
    }
  }

  function onReplace() {
    if (!importCandidate) return;
    const { currentCount, replacedCount, lostByReplace } =
      importCandidate.preview;

    const confirmed = window.confirm(
      `Replace your progress?\n\n` +
        `You'll go from ${currentCount} to ${replacedCount} checked items.\n` +
        `${lostByReplace} checked item${lostByReplace === 1 ? "" : "s"} not in this file will be cleared.\n\n` +
        `This cannot be undone.`,
    );

    if (confirmed) commitImport("replace");
  }

  function onReset() {
    const confirmed = window.confirm(
      `Clear all your progress?\n\n` +
        `${checkedCount} checked item${checkedCount === 1 ? "" : "s"} will be removed from this browser.\n\n` +
        `This cannot be undone. Export a backup first if you might want it back.`,
    );

    if (confirmed) reset();
  }

  return (
    <section className="rounded-lg border border-line bg-surface p-4">
      <h2 className="text-base font-semibold">Your progress</h2>
      <p className="mt-1 text-sm text-muted">
        Everything is saved in this browser only — no account, no sign-in.
        Clearing your browser data clears your progress, so export a backup if
        it matters to you.
      </p>

      <p className="mt-3 text-sm">
        <span className="font-semibold tabular-nums">
          {ready ? checkedCount : "—"}
        </span>{" "}
        <span className="text-muted">items checked</span>
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => exportNow(contentVersion)}
          className="row-tap rounded border border-line bg-surface-2 px-3 text-sm font-medium transition-colors hover:border-accent/50 hover:text-accent"
        >
          Export a backup
        </button>

        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="row-tap rounded border border-line bg-surface-2 px-3 text-sm font-medium transition-colors hover:border-accent/50 hover:text-accent"
        >
          Import a backup
        </button>

        <button
          type="button"
          onClick={onReset}
          className="row-tap rounded border border-line px-3 text-sm text-muted transition-colors hover:border-danger/50 hover:text-danger"
        >
          Reset progress
        </button>

        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          onChange={onFileChosen}
          className="sr-only"
          aria-label="Choose a progress backup file to import"
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}

      {importCandidate ? (
        <div className="mt-3 rounded border border-accent/40 bg-accent/5 p-3">
          <h3 className="text-sm font-semibold">
            Import {importCandidate.preview.incomingCount} checked item
            {importCandidate.preview.incomingCount === 1 ? "" : "s"}
          </h3>

          <ul className="mt-1.5 space-y-0.5 text-xs text-muted">
            <li>
              Merge: you&rsquo;ll go from {importCandidate.preview.currentCount}{" "}
              to {importCandidate.preview.mergedCount} checked.
            </li>
            <li>
              Replace: you&rsquo;ll go from{" "}
              {importCandidate.preview.currentCount} to{" "}
              {importCandidate.preview.replacedCount} checked
              {importCandidate.preview.lostByReplace > 0
                ? `, losing ${importCandidate.preview.lostByReplace}`
                : ""}
              .
            </li>
          </ul>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => commitImport("merge")}
              className="row-tap rounded bg-accent px-3 text-sm font-semibold text-bg transition-opacity hover:opacity-90"
            >
              Merge (recommended)
            </button>
            <button
              type="button"
              onClick={onReplace}
              className="row-tap rounded border border-line px-3 text-sm transition-colors hover:border-danger/50 hover:text-danger"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={cancelImport}
              className="row-tap rounded border border-line px-3 text-sm text-muted transition-colors hover:text-ink"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
