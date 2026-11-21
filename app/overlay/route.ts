import { computeCompletion } from "@/lib/completion";
import {
  getAllGroups,
  getRegistry,
  getRequiredMissionIds,
  getRequirementGroups,
  getTrophies,
  toSlimGroups,
} from "@/lib/data";
import {
  overlayRows,
  parsePanels,
  parseSize,
  parseTheme,
  renderOverlayHtml,
} from "@/lib/overlay";
import { evaluateRequirements } from "@/lib/requirements";
import { decodeSharePayload } from "@/lib/share";
import { summariseTrophies } from "@/lib/trophies";

/**
 * GET /overlay — the streamer overlay, as a browser source for OBS.
 *
 * A route handler rather than a page, for two reasons that both matter:
 *
 *   1. It ships no framework JavaScript. The streamer's machine is already
 *      running the game and encoding video; hydrating React to show six
 *      numbers would spend their CPU for nothing.
 *   2. A page would inherit the site's navigation and footer from the root
 *      layout, and OBS would composite those over their gameplay.
 *
 * Read-only by construction: progress arrives in the existing share-link
 * format, this route has no write path, and it never touches the viewer's own
 * saved progress.
 */

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;

  const theme = parseTheme(params.get("theme"));
  const size = parseSize(params.get("size"));
  const panels = parsePanels(params.get("show"));

  const version = params.get("v");
  const decoded = decodeSharePayload(
    params.get("p"),
    version === null || !/^\d+$/.test(version) ? null : Number(version),
    getRegistry(),
  );

  const checked = new Set(decoded.ok ? decoded.checked : []);

  const items = computeCompletion(toSlimGroups(getAllGroups()), checked);
  const trophies = summariseTrophies(getTrophies(), checked);

  const requiredMissionIds = getRequiredMissionIds();
  const requirements = evaluateRequirements(getRequirementGroups(), {
    checked,
    // A share link carries ticked ids, not entered amounts, so a count
    // requirement shows as met or not rather than part-way.
    counts: {},
    storyComplete:
      requiredMissionIds.length > 0 &&
      requiredMissionIds.every((id) => checked.has(id)),
  });

  const html = renderOverlayHtml({
    rows: overlayRows(panels, {
      requirementsMet: requirements.met,
      requirementsTotal: requirements.total,
      itemsDone: items.requiredCompleted,
      itemsTotal: items.requiredEffectiveTotal,
      trophiesEarned: trophies.earned,
      trophiesTotal: trophies.total,
    }),
    theme,
    size,
    decoded: decoded.ok,
  });

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      // OBS reloads the source on scene changes; a short cache keeps that
      // cheap without making the snapshot feel stale.
      "Cache-Control": "public, max-age=60",
    },
  });
}
