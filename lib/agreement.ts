import type { SourceAgreement } from "./types";
import { ui } from "./ui";

/**
 * How corroborated a compiled fact is, in the one wording this site uses.
 *
 * It lives in its own module because two datasets now depend on it — the 480
 * card locations and the 558 vehicles — and the rule it encodes is the site's
 * central editorial claim: several guides agreeing is not several people
 * checking. Launch-week lists plausibly restate one another and we cannot tell
 * from outside, so nothing here ever says "confirmed".
 *
 * Two copies of that rule would eventually become two different rules.
 *
 * The Spanish keeps that rule, which took some care. The obvious translations
 * are the wrong ones: "Verificado (3+ fuentes)" and "Confirmado por 2 fuentes"
 * both assert that somebody checked, which is the exact claim this site will
 * not make. So the wording stays about agreement — "3+ guías coinciden" — and
 * `tests/agreement.test.ts` fails if "verificado" or "confirmado" appears in
 * any of these labels.
 */

export function agreementLabel(agreement: SourceAgreement): string {
  return ui.agreement.label[agreement];
}

export function agreementBlurb(agreement: SourceAgreement): string {
  return ui.agreement.blurb[agreement];
}

/** Worst first, so a list sorted by this puts what to doubt at the top. */
const ORDER: SourceAgreement[] = ["conflict", "one", "two", "three-plus"];

export function compareAgreement(
  a: SourceAgreement,
  b: SourceAgreement,
): number {
  return ORDER.indexOf(a) - ORDER.indexOf(b);
}
