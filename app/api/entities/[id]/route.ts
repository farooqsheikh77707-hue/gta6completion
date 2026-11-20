import { apiError, apiOk } from "@/lib/api";
import { apiMeta, toApiEntity } from "@/lib/api-shapes";
import { getAllGroups, getManifest } from "@/lib/content";
import { groupHref } from "@/lib/routes";

/**
 * GET /api/entities/:id
 *
 * One entity, with its walkthrough if it has one. A removed entity answers
 * 404 with its status named, rather than pretending it never existed: a
 * caller holding a saved id deserves to know the difference between "wrong
 * id" and "we withdrew this".
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  for (const group of getAllGroups()) {
    const item = group.items.find((entry) => entry.id === id);
    if (!item) continue;

    if (item.status !== "active") {
      return apiError(
        "not-found",
        `entity "${id}" has been withdrawn because it was incorrect`,
        { status: item.status },
      );
    }

    return apiOk(
      {
        ...toApiEntity(item, group, groupHref(group.kind, group.slug)),
        walkthrough: item.walkthrough,
      },
      apiMeta(getManifest()),
    );
  }

  return apiError("not-found", `no entity with id "${id}"`);
}
