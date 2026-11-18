import { progressExportSchema } from "./schema";
import type { ParsedImport } from "./progress";
import { CURRENT_STORAGE_SCHEMA } from "./types";

/**
 * Zod validation of a user-supplied export file.
 *
 * This is the only client-side use of Zod, and it is deliberately in its own
 * module: the UI imports it dynamically when someone actually picks a file, so
 * Zod never lands in the bundle that every checklist page loads.
 */
export function parseImportFile(text: string): ParsedImport {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return {
      ok: false,
      message:
        "That file isn't valid JSON. Pick the .json file you exported from this site.",
    };
  }

  const parsed = progressExportSchema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        "That file isn't a progress export from this site. It needs a storageSchema number and a list of checked item ids.",
    };
  }

  if (parsed.data.storageSchema > CURRENT_STORAGE_SCHEMA) {
    return {
      ok: false,
      message: `That file was written by a newer version of this site (format ${parsed.data.storageSchema}). Reload the page and try again.`,
    };
  }

  return { ok: true, data: parsed.data };
}
