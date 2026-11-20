import { apiNotImplemented } from "@/lib/api";

/**
 * GET /api/progress/export — specified, and deliberately not implemented.
 *
 * There is nothing on a server to export. The tracker writes the same file
 * format this endpoint would have produced, straight from the browser.
 */
export async function GET() {
  return apiNotImplemented(
    "there is no server-side copy of anyone's progress to export.",
    "Use Export in the tracker. It writes the same JSON file, including the content version it was made against.",
  );
}
