import { apiNotImplemented } from "@/lib/api";

/**
 * POST /api/progress/import — specified, and deliberately not implemented.
 *
 * This one is a choice rather than only a gap. Importing happens entirely in
 * the browser today: the file is parsed and validated there, a preview shows
 * exactly what would change, and Merge or Replace is applied with a backup
 * taken first. Adding a server step would mean uploading a record of
 * everything someone has done in a game to a server that has no use for it.
 *
 * If accounts arrive (M7), this becomes the sync entry point and will
 * validate server-side as specified. Until then, refusing is the better
 * answer.
 */
export async function POST() {
  return apiNotImplemented(
    "importing is done in the browser, where the progress already is. Sending a progress file to a server that has no use for it would be worse for privacy, not better.",
    "Use Import in the tracker. It validates the file, previews every change, and backs up what it replaces.",
  );
}
