import { cx } from "@/lib/cx";
import type { RequiredFor100, VerificationStatus } from "@/lib/types";
import { fill, ui } from "@/lib/ui";

/**
 * Small inline tags. The verification tag is the trust signal the big sites
 * do not show, so anything below "confirmed" is labelled.
 */

/*
 * Status tones are deliberately NOT the brand accent. Pink is identity and
 * calls to action; using it for "confirmed in game" would make a verified
 * item read as an alert. Green means settled, pale yellow means reported,
 * amber means contested, grey means nobody has checked.
 *
 * Every tone is paired with a text label at the call site, so none of this
 * information is carried by colour alone.
 *
 * The fills are gone. Each tone used to be a tinted pill with a coloured
 * border, and a page like a requirement detail carries eight or nine of them —
 * which read as nine competing buttons rather than as annotations. They are
 * now a text colour, a hairline, and no fill, so a badge sits in the page the
 * way a margin note sits beside a paragraph. The tone still differs, so
 * nothing about the information changes.
 */
const TONE = {
  neutral: "border-line text-muted",
  done: "border-done/35 text-done",
  warn: "border-warn/35 text-warn",
  disputed: "border-disputed/35 text-disputed",
  accent: "border-accent/35 text-accent",
  danger: "border-danger/35 text-danger",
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
        // Uppercase and tracked out, at 10px. A badge is a label, and setting
        // it in small caps rather than in sentence case stops it reading as
        // part of the sentence it sits next to.
        "inline-flex items-center rounded-sm border px-1.5 py-px text-[10px] leading-[1.45] font-semibold tracking-[0.06em] uppercase whitespace-nowrap",
        TONE[tone],
      )}
    >
      {children}
    </span>
  );
}

/*
 * Six levels of claim, and the gaps between them are the point.
 *
 * In Spanish "confirmado" and "verificado" are near-synonyms in everyday use,
 * which is exactly the collapse these labels exist to prevent. So the two we
 * genuinely confirmed keep "confirmado" — we or an official source did check —
 * and `gameplay-verified` becomes "Comprobado en vídeo" rather than
 * "Verificado": we read it off someone else's footage, not our own save, and
 * naming the video is what keeps that distinction legible.
 *
 * `community-reported` is "Según los jugadores" rather than a passive
 * "Reportado": it names who is making the claim, which is the honest framing
 * and reads naturally in every Spanish variety.
 *
 * Note this vocabulary is deliberately NOT the one in lib/agreement.ts. That
 * one counts how many guides say the same thing and must never imply anybody
 * checked; this one is about who checked. A test pins both halves.
 */
const VERIFICATION_LABEL: Record<VerificationStatus, string> =
  ui.badge.verification.label;

const VERIFICATION_HELP: Record<VerificationStatus, string> =
  ui.badge.verification.help;

/*
 * `unverified` and `disputed` used to share the danger tone, which conflated
 * two different things: nobody has checked this, versus sources contradict
 * each other. Only the second is a warning. The labels and help text are
 * unchanged — this is a colour correction, not a change of status.
 */
const VERIFICATION_TONE: Record<VerificationStatus, BadgeTone> = {
  "confirmed-in-game": "done",
  "officially-confirmed": "done",
  "gameplay-verified": "done",
  "community-reported": "warn",
  unverified: "neutral",
  disputed: "disputed",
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
      <Badge title={ui.badge.requirement.optionalHelp}>
        {ui.badge.requirement.optional}
      </Badge>
    );
  }

  return (
    <Badge tone="warn" title={ui.badge.requirement.unclearHelp}>
      {ui.badge.requirement.unclear}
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
  /*
   * "Contrastado", not "Verificado": contrastar is what Spanish actually
   * calls checking a claim against other published sources, and it carries
   * none of the "somebody tested this" implication that "verificado" would.
   *
   * Two templates rather than one with a plural switch. The English built
   * "1 published source that agree", which is broken grammar nobody noticed
   * because the singular case is rare — and a single source agreeing with
   * itself is a meaningless claim, so the singular says something different.
   */
  const title =
    agreement === 1
      ? ui.badge.crossChecked.helpOne
      : fill(ui.badge.crossChecked.helpMany, { count: String(agreement) });

  return (
    <Badge tone="done" title={title}>
      {fill(ui.badge.crossChecked.label, { count: String(agreement) })}
    </Badge>
  );
}

/** Sources disagree about this item, so the detail is not settled. */
export function ConflictBadge({ conflicts }: { conflicts: string[] }) {
  // The title is the conflict text from the content files, which is data and
  // is translated with the content, not here.
  return (
    <Badge tone="warn" title={conflicts.join("\n")}>
      {ui.badge.conflict}
    </Badge>
  );
}

export { VERIFICATION_LABEL, VERIFICATION_HELP };
