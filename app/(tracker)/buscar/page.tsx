import type { Metadata } from "next";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { Search } from "@/components/Search";
import { TrackerControls } from "@/components/Tracker";
import { getManifest } from "@/lib/content";
import { buildPageMetadata } from "@/lib/seo";
import { Container } from "@/components/Container";

const PATH = "/buscar";

/**
 * A search page is a tool, not a document: it carries no writing of its own
 * that anyone should land on from a search engine, so it is never indexed,
 * whatever the rest of the site's thresholds say.
 */
export const metadata: Metadata = buildPageMetadata({
  title: "Buscar en el seguimiento del 100% de GTA 6",
  description:
    "Busca entre todas las misiones, coleccionables, actividades, vehículos, armas, trofeos y requisitos del 100% que hemos publicado.",
  path: PATH,
  indexable: false,
});

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const initialQuery = Array.isArray(q) ? (q[0] ?? "") : (q ?? "");
  const manifest = getManifest();

  return (
    <Container width="wide">
      <h1 className="pt-6 text-page-title">Buscar</h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Todo lo publicado en el sitio, en un solo lugar. Funcionan tanto las
        palabras incompletas como las faltas de ortografía, y cada resultado
        indica si ya lo has marcado.
      </p>

      <TrackerControls />

      {/* Keyed on the query so arriving at /buscar?q=… from /buscar really
          starts a fresh search, rather than keeping the old box contents. */}
      <Search key={initialQuery} initialQuery={initialQuery} />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />
    </Container>
  );
}
