"use client";

import { useState } from "react";

import { cx } from "@/lib/cx";
import {
  MAX_NOTE_LENGTH,
  PLATFORM_LABEL,
  PROBLEM_MESSAGE,
  SUBMISSION_KIND_LABEL,
  submissionBody,
  submissionUrl,
  validateSubmission,
} from "@/lib/submission";
import type {
  Platform,
  Submission,
  SubmissionKind,
  SubmissionProblem,
} from "@/lib/submission";

/**
 * "Submit evidence", on any page that has something to correct.
 *
 * No account, and nothing is collected: the form builds one structured report
 * and hands it over. Where a destination is configured it opens prefilled;
 * otherwise it copies, and says so rather than implying it was sent.
 */
export function SubmitEvidence({
  entityId,
  entityName,
  path,
  contentVersion,
}: {
  entityId: string;
  entityName: string;
  path: string;
  contentVersion: number;
}) {
  const [kind, setKind] = useState<SubmissionKind>("correction");
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [note, setNote] = useState("");
  const [problems, setProblems] = useState<SubmissionProblem[]>([]);
  const [copied, setCopied] = useState(false);

  const submission: Submission = {
    entityId,
    entityName,
    path,
    kind,
    platform,
    note,
    contentVersion,
  };

  const destination = submissionUrl(submission);

  const check = (): boolean => {
    const found = validateSubmission(submission);
    setProblems(found);
    return found.length === 0;
  };

  const copy = async () => {
    if (!check()) return;

    try {
      await navigator.clipboard.writeText(submissionBody(submission));
      setCopied(true);
    } catch {
      // Clipboard access can be refused; the textarea is still selectable.
      setCopied(false);
    }
  };

  return (
    <details className="mt-8 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm">
      <summary className="row-tap flex cursor-pointer items-center font-medium">
        Something wrong, or confirmed it yourself?
      </summary>

      <p className="mt-2 text-xs text-muted">
        No account needed and nothing is stored by us. Your report is reviewed
        by hand, and only a reviewer who has checked it in game can mark
        anything as confirmed.
      </p>

      <fieldset className="mt-3">
        <legend className="text-xs text-muted/70 uppercase">Report</legend>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {(Object.keys(SUBMISSION_KIND_LABEL) as SubmissionKind[]).map(
            (value) => (
              <button
                key={value}
                type="button"
                aria-pressed={kind === value}
                onClick={() => setKind(value)}
                className={cx(
                  "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
                  kind === value
                    ? "border-accent/60 bg-accent/10 text-ink"
                    : "border-line text-muted hover:bg-surface-2 hover:text-ink",
                )}
              >
                {SUBMISSION_KIND_LABEL[value]}
              </button>
            ),
          )}
        </div>
      </fieldset>

      <fieldset className="mt-2.5">
        <legend className="text-xs text-muted/70 uppercase">Platform</legend>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {(Object.keys(PLATFORM_LABEL) as Platform[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={platform === value}
              onClick={() => setPlatform(platform === value ? null : value)}
              className={cx(
                "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
                platform === value
                  ? "border-accent/60 bg-accent/10 text-ink"
                  : "border-line text-muted hover:bg-surface-2 hover:text-ink",
              )}
            >
              {PLATFORM_LABEL[value]}
            </button>
          ))}
        </div>
      </fieldset>

      <label htmlFor={`note-${entityId}`} className="mt-2.5 block">
        <span className="text-xs text-muted/70 uppercase">What you found</span>
        <textarea
          id={`note-${entityId}`}
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setCopied(false);
          }}
          maxLength={MAX_NOTE_LENGTH}
          rows={4}
          placeholder="What you saw, where, and how you know. If you have a screenshot, attach it when you send this."
          className="mt-1 w-full rounded border border-line bg-surface-2/40 px-2 py-1.5 text-[16px] outline-none focus:border-accent/60"
        />
      </label>

      {problems.length > 0 ? (
        <ul className="mt-1.5 space-y-0.5 text-xs text-danger">
          {problems.map((problem) => (
            <li key={problem}>{PROBLEM_MESSAGE[problem]}</li>
          ))}
        </ul>
      ) : null}

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {destination ? (
          <a
            href={destination}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => {
              if (!check()) event.preventDefault();
            }}
            className="row-tap rounded border border-accent/50 bg-accent/10 px-3 text-xs font-medium hover:bg-accent/20"
          >
            Open a prefilled report →
          </a>
        ) : null}

        <button
          type="button"
          onClick={() => void copy()}
          className="row-tap rounded border border-line px-3 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        >
          {copied ? "Copied" : "Copy the report"}
        </button>
      </div>

      {!destination ? (
        <p className="mt-2 text-xs text-muted">
          There is no submission address set up yet, so this copies the report
          for you to send. It is not submitted anywhere by pressing the button.
        </p>
      ) : (
        <p className="mt-2 text-xs text-muted">
          This opens a public report you can attach a screenshot to. Do not
          include anything you would not want published.
        </p>
      )}
    </details>
  );
}
