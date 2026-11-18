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
  "community-reported": "Community-reported",
  unverified: "Unverified",
};

const VERIFICATION_HELP: Record<VerificationStatus, string> = {
  "confirmed-in-game": "We checked this in game ourselves.",
  "officially-confirmed": "Confirmed by an official source.",
  "community-reported":
    "Reported by players but not yet confirmed in game, so it may be wrong.",
  unverified: "Not verified yet. Treat it as a lead, not a fact.",
};

/** Only rendered for statuses below "confirmed". */
export function VerificationBadge({ status }: { status: VerificationStatus }) {
  return (
    <Badge
      tone={status === "unverified" ? "danger" : "warn"}
      title={VERIFICATION_HELP[status]}
    >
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

export { VERIFICATION_LABEL, VERIFICATION_HELP };
