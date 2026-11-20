import { apiError, apiOk } from "@/lib/api";
import { apiMeta } from "@/lib/api-shapes";
import {
  getAllGroups,
  getManifest,
  getRequirementGroups,
  getSources,
  getTrophies,
} from "@/lib/content";

/**
 * GET /api/sources/:id
 *
 * One source, with everything that cites it. `publishedAt` is null where the
 * page states no date of its own — recording the absence is the point, since
 * inferring one would be making it up.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const source = getSources().find((entry) => entry.id === id);
  if (!source) return apiError("not-found", `no source with id "${id}"`);

  const citedBy: { id: string; name: string; kind: string }[] = [];

  for (const group of getAllGroups()) {
    if (group.evidence?.sources.includes(id)) {
      citedBy.push({ id: group.id, name: group.name, kind: "category" });
    }
    for (const item of group.items) {
      if (item.status !== "active") continue;
      if (item.evidence?.sources.includes(id)) {
        citedBy.push({ id: item.id, name: item.name, kind: "entity" });
      }
    }
  }

  for (const group of getRequirementGroups()) {
    for (const requirement of group.requirements) {
      if (requirement.status !== "active") continue;
      if (requirement.evidence?.sources.includes(id)) {
        citedBy.push({
          id: requirement.id,
          name: requirement.name,
          kind: "requirement",
        });
      }
    }
  }

  for (const trophy of getTrophies()) {
    if (trophy.status !== "active") continue;
    if (trophy.evidence?.sources.includes(id)) {
      citedBy.push({ id: trophy.id, name: trophy.name, kind: "trophy" });
    }
  }

  return apiOk(
    { ...source, citedBy },
    apiMeta(getManifest(), citedBy.length),
  );
}
