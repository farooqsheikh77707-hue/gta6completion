import type { Metadata } from "next";

import { Container } from "@/components/Container";
import { Changelog, LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getChangelog, getManifest } from "@/lib/content";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";

const TITLE = "What has changed — GTA 6 Completion Atlas";
const DESCRIPTION =
  "Every update to the Completion Atlas, newest first: what was added, what was corrected, and what was removed.";
const PATH = "/changelog";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // A record of our own corrections is a thin page for a search engine and a
  // useful one for a reader deciding whether to trust the figures. Indexable
  // because the corrections are the argument: a site that publishes what it
  // got wrong is making a claim nobody else here makes.
  indexable: true,
});

/*
 * The full history, split out from the homepage.
 *
 * The homepage printed ten entries, which came to roughly three quarters of
 * its body text once the summaries grew. The design audit flagged it, and
 * measuring the live page confirmed it. The homepage now shows three and
 * links here.
 */
export default function ChangelogPage() {
  const manifest = getManifest();
  const entries = getChangelog();

  return (
    <Container width="reading">
      <h1 className="pt-6 text-page-title">
        What has changed
      </h1>

      <p className="mt-2 text-sm text-muted">
        Every update to the Atlas, newest first. Each one carries the content
        version it shipped in, which is the same number the tracker shows at
        the bottom of the page, so you can tell whether what you are looking
        at includes a given change.
      </p>

      <p className="mt-3 text-sm text-muted">
        Corrections are listed here as plainly as additions. Several entries
        below are us removing something we should not have published, and
        leaving those out would make this a marketing page rather than a
        record.
      </p>

      <Changelog entries={entries} limit={entries.length} />

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "Changes", path: PATH }])} />
    </Container>
  );
}
