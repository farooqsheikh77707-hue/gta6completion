/**
 * Public evidence submissions, with no account and no server.
 *
 * The specification puts these in a Postgres review queue with screenshots in
 * private R2 storage. Neither exists yet — there is no database wired up, and
 * object storage is a paid service that has not been approved — so this does
 * the same job with the pieces available: the form builds one structured
 * report, and the person sends it through whatever channel is configured.
 *
 * That choice has a real consequence worth being clear about: a submission
 * sent this way is public, and the person doing it can see that it is, which
 * is better than a form that implies privacy it cannot provide. Nothing is
 * collected here — no email, no identity, no storage, so there is nothing to
 * rate-limit and nothing to leak.
 *
 * Screenshots ride along with the report rather than being uploaded, because
 * uploading needs a bucket. Every channel we support takes attachments.
 */

export type SubmissionKind =
  | "confirmation"
  | "correction"
  | "location"
  | "missing";

export const SUBMISSION_KIND_LABEL: Record<SubmissionKind, string> = {
  confirmation: "I confirmed this in game",
  correction: "Something here is wrong",
  location: "I know where this is",
  missing: "Something is missing",
};

export type Platform = "ps5" | "xbox-series" | "pc";

export const PLATFORM_LABEL: Record<Platform, string> = {
  ps5: "PlayStation 5",
  "xbox-series": "Xbox Series X|S",
  pc: "PC",
};

export type Submission = {
  entityId: string;
  entityName: string;
  /** The page it was sent from, so a reviewer can see the context. */
  path: string;
  kind: SubmissionKind;
  platform: Platform | null;
  note: string;
  /** Content version the person was looking at, so stale reports are visible. */
  contentVersion: number;
};

/** Long enough to be worth reviewing, short enough to fit a URL. */
export const MIN_NOTE_LENGTH = 15;
export const MAX_NOTE_LENGTH = 1500;

export type SubmissionProblem =
  | "note-too-short"
  | "note-too-long"
  | "no-kind";

export function validateSubmission(
  submission: Pick<Submission, "kind" | "note">,
): SubmissionProblem[] {
  const problems: SubmissionProblem[] = [];
  const note = submission.note.trim();

  if (!submission.kind) problems.push("no-kind");
  if (note.length < MIN_NOTE_LENGTH) problems.push("note-too-short");
  if (note.length > MAX_NOTE_LENGTH) problems.push("note-too-long");

  return problems;
}

export const PROBLEM_MESSAGE: Record<SubmissionProblem, string> = {
  "no-kind": "Pick what kind of report this is.",
  "note-too-short": `Please write at least ${MIN_NOTE_LENGTH} characters, so a reviewer can act on it.`,
  "note-too-long": `Please keep it under ${MAX_NOTE_LENGTH} characters.`,
};

export function submissionTitle(submission: Submission): string {
  return `[${submission.kind}] ${submission.entityName}`;
}

/**
 * The report itself. Plain text, deliberately: it has to survive being pasted
 * into an issue, an email or a message without turning into mush.
 */
export function submissionBody(submission: Submission): string {
  const lines = [
    `Entity: ${submission.entityName} (${submission.entityId})`,
    `Page: ${submission.path}`,
    `Report: ${SUBMISSION_KIND_LABEL[submission.kind]}`,
    `Platform: ${
      submission.platform ? PLATFORM_LABEL[submission.platform] : "not stated"
    }`,
    `Content version: ${submission.contentVersion}`,
    "",
    submission.note.trim(),
    "",
    "---",
    "Please attach a screenshot if you have one. A report without evidence",
    "can still be useful as a lead, but it will not be marked as confirmed.",
  ];

  return lines.join("\n");
}

/**
 * Where submissions go, if anywhere.
 *
 * Unset by default and on purpose: pointing the public at a particular
 * destination is not something this file should decide. With nothing
 * configured, the form still works — it produces a report to copy — and says
 * so plainly rather than pretending to send it.
 */
export function submissionDestination(): string | null {
  const configured = process.env.NEXT_PUBLIC_SUBMISSIONS_URL?.trim();
  return configured ? configured : null;
}

/**
 * Builds the destination link. A GitHub `issues/new` URL takes `title` and
 * `body` as query parameters; anything else gets them too and can ignore
 * them. Returns null when nothing is configured, or when the URL is not one
 * we can safely append to.
 */
export function submissionUrl(
  submission: Submission,
  destination: string | null = submissionDestination(),
): string | null {
  if (!destination) return null;

  let url: URL;
  try {
    url = new URL(destination);
  } catch {
    return null;
  }

  // Only ever http(s): a configured `javascript:` or `data:` URL must not be
  // turned into a link the page will happily open.
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  url.searchParams.set("title", submissionTitle(submission));
  url.searchParams.set("body", submissionBody(submission));

  return url.toString();
}
