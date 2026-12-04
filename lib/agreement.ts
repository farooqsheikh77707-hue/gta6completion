import type { SourceAgreement } from "./types";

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
 */

export function agreementLabel(agreement: SourceAgreement): string {
  switch (agreement) {
    case "three-plus":
      return "3+ guides agree";
    case "two":
      return "2 guides agree";
    case "one":
      return "1 guide only";
    case "conflict":
      return "Guides disagree";
  }
}

export function agreementBlurb(agreement: SourceAgreement): string {
  switch (agreement) {
    case "three-plus":
      return "At least three published guides say the same thing.";
    case "two":
      return "Two published guides say the same thing.";
    case "one":
      return "Only one guide has published this, so treat it as a lead rather than a fact.";
    case "conflict":
      return "Guides contradict each other. Every reported version is shown; we do not know which is right.";
  }
}

/** Worst first, so a list sorted by this puts what to doubt at the top. */
const ORDER: SourceAgreement[] = ["conflict", "one", "two", "three-plus"];

export function compareAgreement(
  a: SourceAgreement,
  b: SourceAgreement,
): number {
  return ORDER.indexOf(a) - ORDER.indexOf(b);
}
