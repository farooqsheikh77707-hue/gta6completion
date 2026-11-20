import { apiNotImplemented } from "@/lib/api";

/**
 * POST /api/progress/events — specified, and deliberately not implemented.
 *
 * The event log exists to merge progress between devices, which only means
 * something once there are accounts to merge across (M7). Accepting events
 * now would mean storing them somewhere, and there is no database wired up.
 *
 * The merge rules the events are for are already decided and recorded in
 * supabase/migrations/0001_core_schema.sql: ordinary states take the latest
 * valid event, monotonic ones (found, scanned, studied, completed) merge
 * upward so an older device can never undo progress.
 */
export async function POST() {
  return apiNotImplemented(
    "progress events need an account and a database to merge across devices. Neither is wired up.",
    "Move progress between devices with the tracker's export and import, or a share link.",
  );
}
