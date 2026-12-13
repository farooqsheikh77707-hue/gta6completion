import type { ContentBundle } from "./content-core";
import { groupHref } from "./routes";
import type { Evidence, Missable } from "./types";
import { missionName } from "./mission-names";

/**
 * Everything that can be locked out of a playthrough, gathered in one place.
 *
 * This matters more in GTA 6 than in earlier games because missions cannot be
 * replayed, so a missed one is missed for that save. That also raises the cost
 * of being wrong: a player who is told something is permanently lost may
 * restart a fifty-hour playthrough over it.
 *
 * So the rule here is the opposite of the usual completeness instinct. A claim
 * is only published with the confidence its evidence supports, and
 * `confidence: "disputed"` is a first-class outcome rather than a gap to be
 * filled in. Spec 10.2: do not tell players something is permanently missable
 * without strong evidence.
 */

export type MissableConfidence =
  /** Sources agree it is permanently lost. */
  | "permanent"
  /** Sources agree it can be recovered, or an alternative exists. */
  | "recoverable"
  /** Sources disagree, or nobody has established it. */
  | "disputed";

export type MissableClaim = {
  entityId: string;
  entityName: string;
  /** "mission", "activity", "collectible", "catalogue" or "trophy". */
  kind: string;
  /** Where the reader can act on it. */
  href: string;
  /** True where the entity's own name is a story spoiler. */
  spoiler: boolean;
  missable: Missable;
  confidence: MissableConfidence;
  /** The entity's own evidence, which is not the claim's evidence. */
  entityEvidence: Evidence | null;
};

export function missableConfidence(missable: Missable): MissableConfidence {
  if (missable.permanent === null) return "disputed";
  return missable.permanent ? "permanent" : "recoverable";
}

export const CONFIDENCE_LABEL: Record<MissableConfidence, string> = {
  permanent: "Se puede perder para siempre",
  recoverable: "Se puede perder, pero se recupera",
  disputed: "Las fuentes no coinciden",
};

export const CONFIDENCE_HELP: Record<MissableConfidence, string> = {
  permanent:
    "Según los informes, desaparece para siempre en esa partida una vez pasado el plazo.",
  recoverable:
    "Todavía puedes conseguirlo más tarde, o hay otra forma de llegar a lo mismo.",
  disputed:
    "Las guías se contradicen y nadie lo ha demostrado jugando. La opción segura sigue siendo la opción segura.",
};

/**
 * Ordered so the claims a player must act on soonest come first, and within
 * that, the ones we are least sure about last — a disputed claim should not
 * head a list of established ones.
 */
const CONFIDENCE_ORDER: MissableConfidence[] = [
  "permanent",
  "disputed",
  "recoverable",
];

export function collectMissables(bundle: ContentBundle): MissableClaim[] {
  const claims: MissableClaim[] = [];

  for (const group of bundle.allGroups) {
    for (const item of group.items) {
      if (item.status !== "active" || !item.missable) continue;

      claims.push({
        entityId: item.id,
        entityName: missionName(item),
        kind: group.kind === "chapter" ? "mission" : group.kind,
        href: groupHref(group.kind, group.slug),
        spoiler: item.spoiler,
        missable: item.missable,
        confidence: missableConfidence(item.missable),
        entityEvidence: item.evidence,
      });
    }
  }

  for (const trophy of bundle.trophies) {
    if (trophy.status !== "active" || !trophy.missable) continue;

    claims.push({
      entityId: trophy.id,
      entityName: trophy.name,
      kind: "trophy",
      href: "/trofeos",
      // Hidden trophies are story beats, so their names are spoilers.
      spoiler: trophy.hidden,
      missable: trophy.missable,
      confidence: missableConfidence(trophy.missable),
      entityEvidence: trophy.evidence,
    });
  }

  return claims.sort(
    (a, b) =>
      CONFIDENCE_ORDER.indexOf(a.confidence) -
        CONFIDENCE_ORDER.indexOf(b.confidence) ||
      a.entityName.localeCompare(b.entityName),
  );
}

export type MissableSummary = {
  total: number;
  permanent: number;
  disputed: number;
  recoverable: number;
};

export function summariseMissables(
  claims: readonly MissableClaim[],
): MissableSummary {
  return {
    total: claims.length,
    permanent: claims.filter((claim) => claim.confidence === "permanent")
      .length,
    disputed: claims.filter((claim) => claim.confidence === "disputed").length,
    recoverable: claims.filter((claim) => claim.confidence === "recoverable")
      .length,
  };
}

/**
 * Whether the missables page has earned indexing.
 *
 * Judged on published claims that carry their own evidence, not on the count
 * of claims. A page listing warnings nobody sourced is worse than no page:
 * a missable warning is acted on, so an unsupported one costs the reader
 * real time.
 */
export const MIN_EVIDENCED_MISSABLES = 2;

export function missablesPageIsIndexable(claims: readonly MissableClaim[]): {
  indexable: boolean;
  reason: string;
} {
  const evidenced = claims.filter(
    (claim) =>
      claim.missable.evidence !== null || claim.entityEvidence !== null,
  );

  if (evidenced.length >= MIN_EVIDENCED_MISSABLES) {
    return {
      indexable: true,
      reason: `${evidenced.length} missable claims carrying their own evidence`,
    };
  }

  return {
    indexable: false,
    reason: `only ${evidenced.length} of ${MIN_EVIDENCED_MISSABLES} evidenced missable claims`,
  };
}
