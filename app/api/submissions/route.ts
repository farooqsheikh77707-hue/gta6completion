import { apiNotImplemented } from "@/lib/api";

/**
 * POST /api/submissions — specified, and deliberately not implemented.
 *
 * A submission endpoint has to put the submission somewhere and hold the
 * screenshot that goes with it. That needs the database for the review queue
 * and object storage for the file; neither exists, and object storage is a
 * paid service that has not been approved.
 *
 * Accepting submissions into nowhere would be worse than refusing them: the
 * person would believe their report had been filed. The form on the site
 * builds the same structured report and hands it over instead, and says
 * plainly that nothing is stored.
 */
export async function POST() {
  return apiNotImplemented(
    "submissions need a review queue and private screenshot storage. Neither is wired up, so a submission accepted here would go nowhere.",
    "Use the report form on any category, requirement or trophy page. It builds the same structured report for you to send.",
  );
}
