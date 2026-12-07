import type { Metadata } from "next";
import Link from "next/link";

import { Changelog, Methodology } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getChangelog, getManifest } from "@/lib/content";
import { buildPageMetadata, formatDate } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const TITLE = "How the GTA 6 Completion Tracker Works";
const DESCRIPTION =
  "How this GTA 6 tracker calculates 100% completion, what makes a result provisional, how spoiler-free mode works, and how every item is verified before it is published.";
const PATH = "/how-it-works";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // Original explanatory writing, not a thin checklist, so it stands on its
  // own regardless of how many items are published.
  indexable: true,
});

export default function HowItWorksPage() {
  const manifest = getManifest();

  return (
    <Container>
      <h1 className="pt-6 text-page-title">
        How this tracker works
      </h1>
      <p className="mt-2 mb-6 text-sm text-muted">
        How completion is calculated, what &ldquo;provisional&rdquo; means,
        how spoilers are handled and how each item is verified before it
        appears.
      </p>

      <Methodology />

      <Changelog entries={getChangelog()} />

      <p className="mt-8 text-sm">
        <Link href="/" className="font-medium hover:text-accent">
          ← Back to the tracker
        </Link>
      </p>

      <p className="mt-8 text-xs text-muted/70">
        Sources last reviewed {formatDate(manifest.updatedAt)}.
      </p>

      <JsonLd data={pageGraphJsonLd([{ name: "How it works", path: PATH }])} />
    </Container>
  );
}
