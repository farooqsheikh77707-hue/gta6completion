"use client";

import { useRef, useState } from "react";

import { useProgress } from "@/components/ProgressProvider";
import { formatCount } from "@/lib/locale";
import { fill, ui } from "@/lib/ui";

const COPY = ui.data;

/*
 * Singular and plural as separate strings, not a bolted-on "s".
 *
 * The English built five of these with `${n} item${n === 1 ? "" : "s"}`,
 * which works in English and in almost no other language: Spanish inflects
 * the verb and the adjective too, so "se borrará 1 elemento" and "se borrarán
 * 3 elementos" differ in three places, not one.
 */
const plural = (count: number, one: string, many: string): string =>
  count === 1 ? one : fill(many, { count: formatCount(count) });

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
      setError(COPY.unreadable);
    }
  }

  function onReplace() {
    if (!importCandidate) return;
    const { currentCount, replacedCount, lostByReplace } =
      importCandidate.preview;

    const confirmed = window.confirm(
      `${COPY.confirmReplaceTitle}\n\n` +
        `${fill(COPY.confirmReplaceCounts, {
          from: formatCount(currentCount),
          to: formatCount(replacedCount),
        })}\n` +
        `${plural(
          lostByReplace,
          COPY.confirmReplaceLostOne,
          COPY.confirmReplaceLostMany,
        )}\n\n` +
        COPY.confirmUndone,
    );

    if (confirmed) commitImport("replace");
  }

  function onReset() {
    const confirmed = window.confirm(
      `${COPY.confirmResetTitle}\n\n` +
        `${plural(
          checkedCount,
          COPY.confirmResetOne,
          COPY.confirmResetMany,
        )}\n\n` +
        COPY.confirmResetUndone,
    );

    if (confirmed) reset();
  }

  return (
    <section id="your-progress" className="rounded-lg border border-line bg-surface p-4">
      <h2 className="text-base font-semibold">{COPY.heading}</h2>
      <p className="mt-1 text-sm text-muted">{COPY.blurb}</p>

      <p className="mt-3 text-sm">
        <span className="font-semibold tabular-nums">
          {formatCount(checkedCount)}
        </span>{" "}
        <span className="text-muted">{COPY.itemsChecked}</span>
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <ShareButton />

        <button
          type="button"
          onClick={() => exportNow(contentVersion)}
          className="row-tap rounded border border-line bg-surface-2 px-3 text-sm font-medium transition-colors hover:border-accent/50 hover:text-accent"
        >
          {COPY.export}
        </button>

        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="row-tap rounded border border-line bg-surface-2 px-3 text-sm font-medium transition-colors hover:border-accent/50 hover:text-accent"
        >
          {COPY.import}
        </button>

        <button
          type="button"
          onClick={onReset}
          className="row-tap rounded border border-line px-3 text-sm text-muted transition-colors hover:border-danger/50 hover:text-danger"
        >
          {COPY.reset}
        </button>

        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          onChange={onFileChosen}
          className="sr-only"
          aria-label={COPY.fileLabel}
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

      <ShareResult contentVersion={contentVersion} />

      {importCandidate ? (
        <div className="mt-3 rounded border border-accent/40 bg-accent/5 p-3">
          <h3 className="text-sm font-semibold">
            {plural(
              importCandidate.preview.incomingCount,
              COPY.importHeadingOne,
              COPY.importHeadingMany,
            )}
          </h3>

          <ul className="mt-1.5 space-y-0.5 text-xs text-muted">
            <li>
              {fill(COPY.mergePreview, {
                from: formatCount(importCandidate.preview.currentCount),
                to: formatCount(importCandidate.preview.mergedCount),
              })}
            </li>
            {/*
              Two whole sentences rather than one with a clause tacked on.
              The English appended ", losing N" to a finished sentence and
              then added the full stop separately, which left the Spanish
              with no way to put "y perderás N" before the period.
            */}
            <li>
              {importCandidate.preview.lostByReplace > 0
                ? fill(COPY.replacePreviewLosing, {
                    from: formatCount(importCandidate.preview.currentCount),
                    to: formatCount(importCandidate.preview.replacedCount),
                    lost: formatCount(importCandidate.preview.lostByReplace),
                  })
                : fill(COPY.replacePreview, {
                    from: formatCount(importCandidate.preview.currentCount),
                    to: formatCount(importCandidate.preview.replacedCount),
                  })}
            </li>
          </ul>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => commitImport("merge")}
              className="row-tap rounded bg-accent px-3 text-sm font-semibold text-bg transition-opacity hover:opacity-90"
            >
              {COPY.merge}
            </button>
            <button
              type="button"
              onClick={onReplace}
              className="row-tap rounded border border-line px-3 text-sm transition-colors hover:border-danger/50 hover:text-danger"
            >
              {COPY.replace}
            </button>
            <button
              type="button"
              onClick={cancelImport}
              className="row-tap rounded border border-line px-3 text-sm text-muted transition-colors hover:text-ink"
            >
              {COPY.cancel}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function ShareButton() {
  const { shareLink, createShareLink, ready, checkedCount } = useProgress();

  return (
    <button
      type="button"
      onClick={() => void createShareLink()}
      disabled={!ready || shareLink.status === "building"}
      className="row-tap rounded border border-accent/50 bg-accent/10 px-3 text-sm font-medium text-accent transition-colors hover:bg-accent/20 disabled:opacity-50"
    >
      {shareLink.status === "building"
        ? COPY.shareBuilding
        : ready && checkedCount > 0
          ? fill(COPY.shareWithCount, { count: formatCount(checkedCount) })
          : COPY.share}
    </button>
  );
}

/**
 * The resulting link. Nothing is uploaded: the whole checked set is encoded
 * into the URL itself, so the link works with no account and no server record.
 */
function ShareResult({ contentVersion }: { contentVersion: number }) {
  const { shareLink, resetShareLink, exportNow } = useProgress();
  const [copied, setCopied] = useState(false);

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard access can be refused; the input is selectable as a fallback.
      setCopied(false);
    }
  }

  if (shareLink.status === "idle" || shareLink.status === "building") {
    return null;
  }

  if (shareLink.status === "nothing-to-share") {
    return (
      <p className="mt-3 rounded border border-line bg-surface-2 px-3 py-2 text-sm text-muted">
        {COPY.nothingToShare}
      </p>
    );
  }

  if (shareLink.status === "too-large") {
    return (
      <div className="mt-3 rounded border border-warn/40 bg-warn/10 p-3 text-sm">
        <p className="text-warn">
          {fill(COPY.tooLarge, { chars: formatCount(shareLink.chars) })}
        </p>
        <button
          type="button"
          onClick={() => exportNow(contentVersion)}
          className="row-tap mt-2 rounded border border-line px-3 text-sm font-medium transition-colors hover:border-accent/50 hover:text-accent"
        >
          {COPY.exportInstead}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded border border-accent/40 bg-accent/5 p-3">
      <h3 className="text-sm font-semibold">{COPY.linkHeading}</h3>

      <div className="mt-2 flex flex-wrap gap-2">
        <input
          readOnly
          value={shareLink.url}
          onFocus={(event) => event.currentTarget.select()}
          aria-label={COPY.linkLabel}
          className="row-tap min-w-0 flex-1 rounded border border-line bg-bg px-2 text-xs"
        />
        <button
          type="button"
          onClick={() => void copy(shareLink.url)}
          className="row-tap shrink-0 rounded bg-accent px-3 text-sm font-semibold text-bg transition-opacity hover:opacity-90"
        >
          {copied ? COPY.copied : COPY.copy}
        </button>
        <button
          type="button"
          onClick={resetShareLink}
          className="row-tap shrink-0 rounded border border-line px-3 text-sm text-muted transition-colors hover:text-ink"
        >
          {COPY.done}
        </button>
      </div>

      <p className="mt-2 text-xs text-muted">
        {COPY.readOnly}
        {shareLink.omittedCount > 0
          ? plural(
              shareLink.omittedCount,
              COPY.omittedOne,
              COPY.omittedMany,
            )
          : ""}
      </p>
    </div>
  );
}
