import { apiNotImplemented } from "@/lib/api";

/**
 * GET /api/progress — specified, and deliberately not implemented.
 *
 * Reading a player's progress from a server requires that a server have it,
 * which requires accounts and cloud sync (M7). Neither exists: progress lives
 * in the browser, in IndexedDB with a localStorage fallback, and is never
 * transmitted.
 *
 * This answers 501 rather than 404 on purpose. A 404 would read as a bug in
 * the caller's URL; this says what is missing and what to use instead.
 */
export async function GET() {
  return apiNotImplemented(
    "progress is stored only in the browser, so there is nothing for a server to return. Accounts and cloud sync are not built.",
    "Read progress on the client, or export it from the tracker as a JSON file.",
  );
}

export async function POST() {
  return apiNotImplemented(
    "there is no server-side progress to write to.",
    "Changes are saved in the browser as they are made.",
  );
}
