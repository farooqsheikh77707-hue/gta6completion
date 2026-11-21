import { cx } from "@/lib/cx";
import type { RequiredFor100, VerificationStatus } from "@/lib/types";

/**
 * Small inline tags. The verification tag is the trust signal the big sites
 * do not show, so anything below "confirmed" is labelled.
 */

const TONE = {
  neutral: "border-line bg-surface-2 text-muted",
  warn: "border-warn/40 bg-warn/10 text-warn",
  accent: "border-accent/40 bg-accent/10 text-accent",
  danger: "border-danger/40 bg-danger/10 text-danger",
} as const;

export type BadgeTone = keyof typeof TONE;

export function Badge({
  children,
  tone = "neutral",
  title,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cx(
        "inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap",
        TONE[tone],
      )}
    >
      {children}
    </span>
  );
}

const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  "confirmed-in-game": "Confirmed in game",
  "officially-confirmed": "Officially confirmed",
  // Not "confirmed": we read this off someone else's footage, not our own save.
  "gameplay-verified": "Verified from gameplay footage",
  "community-reported": "Community-reported",
  unverified: "Unverified",
  disputed: "Disputed",
};

const VERIFICATION_HELP: Record<VerificationStatus, string> = {
  "confirmed-in-game": "We checked this in game ourselves.",
  "officially-confirmed": "Confirmed by an official source.",
  "gameplay-verified":
    "Read off a public in-game screenshot or video by us. We have not checked it in our own game.",
  "community-reported":
    "Reported by players but not yet confirmed in game, so it may be wrong.",
  unverified: "Not verified yet. Treat it as a lead, not a fact.",
  disputed:
    "Public footage contradicts this. We have left both versions visible rather than guessing which is right.",
};

const VERIFICATION_TONE: Record<VerificationStatus, BadgeTone> = {
  "confirmed-in-game": "accent",
  "officially-confirmed": "accent",
  "gameplay-verified": "accent",
  "community-reported": "warn",
  unverified: "danger",
  disputed: "danger",
};

/**
 * Rendered for every status below "confirmed in game", and for disputes.
 *
 * `gameplay-verified` gets a badge too, even though it counts as confirmed for
 * indexing: it is a different claim from having played it, so it is never left
 * unlabelled.
 */
export function VerificationBadge({ status }: { status: VerificationStatus }) {
  return (
    <Badge tone={VERIFICATION_TONE[status]} title={VERIFICATION_HELP[status]}>
      {VERIFICATION_LABEL[status]}
    </Badge>
  );
}

export function RequirementBadge({ value }: { value: RequiredFor100 }) {
  if (value === true) return null;

  if (value === false) {
    return (
      <Badge title="Counted separately. It never affects the main percentage.">
        Optional
      </Badge>
    );
  }

  return (
    <Badge
      tone="warn"
      title="Nobody has confirmed whether this counts toward 100%, so it is left out of the percentage."
    >
      Unclear if it counts
    </Badge>
  );
}

/**
 * Compiled from public sources that agree with each other.
 *
 * Deliberately says "publications", not "independent sources". Three sites
 * agreeing is not three independent investigations — several launch-week
 * checklists plausibly restate one another, and we cannot tell from outside.
 * Claiming independence we never established would be the same overclaim the
 * verification labels exist to avoid.
 */
export function CrossCheckedBadge({ agreement }: { agreement: number }) {
  return (
    <Badge
      tone="accent"
      title={`Stated by ${agreement} published ${agreement === 1 ? "source" : "sources"} that agree. Independent origin not established, and not confirmed in game by us.`}
    >
      Cross-checked ×{agreement}
    </Badge>
  );
}

/** Sources disagree about this item, so the detail is not settled. */
export function ConflictBadge({ conflicts }: { conflicts: string[] }) {
  return (
    <Badge tone="warn" title={conflicts.join("\n")}>
      Sources disagree
    </Badge>
  );
}

export { VERIFICATION_LABEL, VERIFICATION_HELP };
