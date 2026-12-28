import { collectiblePath } from "@/lib/paths";
import type { Metadata } from "next";

import {
  LastVerified,
  MethodologySummary,
  RelatedCategories,
} from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { Tracker, TrackerControls } from "@/components/Tracker";
import {
  getAllGroups,
  getCollectibleGroups,
  getManifest,
  toSlimGroups,
} from "@/lib/content";
import { hubIsIndexable } from "@/lib/indexable";
import {
  buildPageMetadata,
  formatDate,
  itemListJsonLd,
} from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { CategoryCards } from "@/components/CategoryCards";
import { Container } from "@/components/Container";

const TITLE = "Lista y seguimiento de coleccionables de GTA 6";
// Was "with a checkbox per item, location hints" — neither of which exists
// yet. A description that promises what the page does not have is the kind
// of thing that gets a result clicked once and never again.
const DESCRIPTION =
  "Las nueve categorías de coleccionables de GTA 6 que cuentan para el 100%, cuántos necesitas de cada una y qué se sabe sobre cómo encontrarlos.";
const PATH = "/coleccionables";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // The hub qualifies as soon as one category does.
  indexable: hubIsIndexable(getCollectibleGroups()).indexable,
});

export default function CollectiblesPage() {
  const manifest = getManifest();
  const collectibles = getCollectibleGroups();

  // Is there a single thing on this page a visitor could tick?
  const anyTrackable = collectibles.some((group) =>
    group.items.some((item) => item.status === "active"),
  );

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        Lista y seguimiento de coleccionables de GTA 6
      </h1>
      <p className="mt-2 text-sm text-muted">
        {anyTrackable
          ? "Márcalos a medida que los encuentres. Cuando un total todavía no está confirmado, la cuenta lo dice en lugar de adivinar."
          : "Nueve categorías cuentan para el 100%. Nadie ha publicado todavía una lista completa de ubicaciones una a una para ninguna de ellas, así que no hay nada que marcar; lo que sí tenemos está explicado categoría por categoría."}
      </p>

      {/* The checklist interface only appears when there is something to
          tick. Rendering a search box, a filter row and a 0% progress bar
          over nine empty categories made the page look broken. */}
      {anyTrackable ? (
        <>
          <TrackerControls />

          <Tracker
            allGroups={toSlimGroups(getAllGroups())}
            displayGroups={collectibles}
            lastVerified={formatDate(manifest.updatedAt)}
          />
        </>
      ) : (
        <CategoryCards
          groups={collectibles}
          hrefFor={(group) =>
            group.slug ? collectiblePath(group.slug) : null
          }
        />
      )}

      {collectibles.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
          Todavía no hay categorías de coleccionables publicadas. Aparecen aquí
          a medida que los jugadores las confirman y nosotros las verificamos en
          el juego.
        </p>
      ) : null}

      <RelatedCategories categories={collectibles} />
      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={itemListJsonLd(TITLE, PATH, collectibles)} />
      <JsonLd data={pageGraphJsonLd([{ name: "Coleccionables", path: PATH }])} />
    </Container>
  );
}
