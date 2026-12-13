import type { Metadata } from "next";

import { Container } from "@/components/Container";
import { Changelog, LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getChangelog, getManifest } from "@/lib/content";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";

const TITLE = "Qué ha cambiado en GTA 6 Completion Atlas";
const DESCRIPTION =
  "Todas las actualizaciones de Completion Atlas, de la más reciente a la más antigua: qué se ha añadido, qué se ha corregido y qué se ha quitado.";
const PATH = "/cambios";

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
        Qué ha cambiado
      </h1>

      <p className="mt-2 text-sm text-muted">
        Todas las actualizaciones del Atlas, de la más reciente a la más
        antigua. Cada una lleva la versión de contenido con la que salió, que
        es el mismo número que el seguimiento muestra al pie de la página, así
        que puedes saber si lo que estás viendo incluye un cambio concreto.
      </p>

      <p className="mt-3 text-sm text-muted">
        Las correcciones aparecen aquí con la misma claridad que lo añadido.
        Varias de las entradas de abajo son cosas que quitamos porque no
        deberíamos haberlas publicado, y dejarlas fuera convertiría esto en una
        página de marketing en lugar de un registro.
      </p>

      <Changelog entries={entries} limit={entries.length} />

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "Cambios", path: PATH }])} />
    </Container>
  );
}
