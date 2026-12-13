import type { Metadata } from "next";

import { LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { OverlayBuilder } from "@/components/OverlayBuilder";
import { getManifest } from "@/lib/data";
import { PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

/*
 * The h1 rather than the meta title, because this string is both the WebPage
 * name and the last breadcrumb crumb, and a breadcrumb that prints "GTA 6
 * Stream Overlay for OBS" as its trailing step is a title pretending to be a
 * crumb. Still awaiting translation along with the rest of the tool pages.
 */
const NAME = "Overlay para streaming";
const DESCRIPTION =
  "Crea un overlay como fuente de navegador que muestra en tu stream tu progreso del 100% en GTA 6. Sin cuenta ni plugin: una sola URL que pegas en OBS.";
const PATH = PATHS.overlaySetup;

export const metadata: Metadata = buildPageMetadata({
  title: "Overlay de GTA 6 para streaming en OBS",
  description: DESCRIPTION,
  path: PATH,
  // Original explanatory writing plus a working tool.
  indexable: true,
});

export default function OverlaySetupPage() {
  const manifest = getManifest();

  return (
    <Container>
      <h1 className="pt-6 text-page-title">{NAME}</h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Una fuente de navegador para OBS que muestra tu progreso. Sin cuenta,
        sin plugin y sin instalar nada: tu progreso viaja dentro de la URL, igual
        que en un enlace para compartir.
      </p>

      <OverlayBuilder />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Cómo añadirlo en OBS</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
          <li>Fuentes → + → Navegador.</li>
          <li>Pega la URL de arriba.</li>
          <li>
            Pon un tamaño de unos <strong className="text-ink">420 × 260</strong>{" "}
            para Mediano. Pequeño y Grande se escalan a partir de ahí.
          </li>
          <li>
            Deja desactivada la opción <em>Apagar la fuente cuando no esté
            visible</em>, para que no se recargue con cada cambio de escena.
          </li>
          <li>
            Usa el tema <strong className="text-ink">Transparente</strong> y OBS
            lo superpondrá directamente sobre la imagen del juego, sin ningún
            recuadro alrededor.
          </li>
        </ol>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Qué hace y qué no hace</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>
            <strong className="text-ink">Solo lectura.</strong> El overlay no
            puede cambiar el progreso de nadie, tampoco el tuyo, y quien abra la
            URL solo ve las cifras que lleva.
          </li>
          <li>
            <strong className="text-ink">Una instantánea, no una emisión en directo.</strong>{" "}
            Las cifras quedan fijadas cuando generas la URL. Vuelve a generarla y
            actualiza la fuente de navegador para ponerla al día.
          </li>
          <li>
            <strong className="text-ink">Sin cuenta y sin rastreo.</strong> No
            hay ningún estado guardado en un servidor detrás, así que no hay nada
            en lo que iniciar sesión ni nada guardado sobre tu stream.
          </li>
          <li>
            Solo muestra la partida activa, y nunca mezcla dos partidas.
          </li>
        </ul>
      </section>

      <LastVerified updatedAt={manifest.updatedAt} />

      {/*
        This was the one real page on the site with no WebPage node. Not
        because anybody decided it should not have one: it was the only page
        that never had a breadcrumb either, so when every breadcrumb call site
        moved onto the page graph, there was nothing here to convert. A page
        outside the graph is a page a crawler reads as unrelated to the site
        it was served from.

        No mainEntity. The page is a tool, and what it builds is a URL, not an
        entity worth a node.
      */}
      <JsonLd
        data={pageGraphJsonLd([{ name: NAME, path: PATH }], {
          description: DESCRIPTION,
          dateModified: manifest.updatedAt,
        })}
      />
    </Container>
  );
}
