import type { Metadata } from "next";
import Link from "next/link";

import { Changelog, Methodology } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getChangelog, getManifest } from "@/lib/content";
import { buildPageMetadata, formatDate } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const TITLE = "Cómo funciona el seguimiento del 100% de GTA 6";
const DESCRIPTION =
  "Cómo calcula este seguimiento de GTA 6 el 100%, qué hace que un resultado sea provisional, cómo funciona el modo sin spoilers y cómo se verifica cada elemento antes de publicarlo.";
const PATH = "/como-funciona";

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
        Cómo funciona este seguimiento
      </h1>
      <p className="mt-2 mb-6 text-sm text-muted">
        Cómo se calcula el progreso, qué significa &ldquo;provisional&rdquo;,
        cómo se tratan los spoilers y cómo se verifica cada elemento antes de
        que aparezca.
      </p>

      <Methodology />

      <Changelog entries={getChangelog()} />

      <p className="mt-8 text-sm">
        <Link href="/" className="font-medium hover:text-accent">
          ← Volver al seguimiento
        </Link>
      </p>

      <p className="mt-8 text-xs text-muted/70">
        Fuentes revisadas por última vez el {formatDate(manifest.updatedAt)}.
      </p>

      <JsonLd data={pageGraphJsonLd([{ name: "Cómo funciona", path: PATH }])} />
    </Container>
  );
}
