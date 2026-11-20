import { apiOk } from "@/lib/api";
import { apiMeta } from "@/lib/api-shapes";
import { getManifest, getRequirementGroups } from "@/lib/content";

/**
 * GET /api/completion/requirements
 *
 * The official 100% checklist: 35 requirements with the exact amount each one
 * needs and how many exist in total where that is known.
 *
 * Deliberately no percentage. A percentage needs a player's progress, which
 * lives in their browser and never reaches a server, and the per-requirement
 * weights the game uses are not published — so any single number here would
 * be invented. Callers combine these with their own progress.
 */
export const dynamic = "force-static";

export async function GET() {
  const groups = getRequirementGroups();

  const rows = groups.map((group) => ({
    id: group.id,
    name: group.name,
    blurb: group.blurb,
    /** Reported share of in-game completion. Display only; never multiplied out. */
    weightPercent: group.weightPercent,
    weightEvidence: group.weightEvidence,
    requirements: group.requirements
      .filter((requirement) => requirement.status === "active")
      .map((requirement) => ({
        id: requirement.id,
        name: requirement.name,
        type: requirement.type,
        required: requirement.required,
        totalAvailable: requirement.totalAvailable,
        unlockNote: requirement.unlockNote,
        notes: requirement.notes,
        derivedFrom: requirement.derivedFrom,
        verification: requirement.verification,
        evidence: requirement.evidence,
      })),
  }));

  const count = rows.reduce((sum, group) => sum + group.requirements.length, 0);

  return apiOk(rows, apiMeta(getManifest(), count));
}
