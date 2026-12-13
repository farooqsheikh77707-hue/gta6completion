import { PATHS } from "@/lib/paths";
import { ui } from "@/lib/ui";
import type { Metadata } from "next";
import Link from "next/link";

import {
  LastVerified,
  MethodologySummary,
  RelatedCategories,
} from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { Tracker, TrackerControls } from "@/components/Tracker";
import { WalkthroughIndex } from "@/components/WalkthroughIndex";
import {
  getAllGroups,
  getCollectibleGroups,
  getManifest,
  getMissionGroups,
  toSlimGroups,
} from "@/lib/content";
import { missionsPageIsIndexable } from "@/lib/indexable";
import {
  buildPageMetadata,
  formatDate,
  itemListJsonLd,
} from "@/lib/seo";
import { Container } from "@/components/Container";
import { missionsWithPages } from "@/lib/missions";
import { pageGraphJsonLd } from "@/lib/structured-data";

const TITLE = "Misiones de GTA 6: lista completa y guías paso a paso";
const DESCRIPTION =
  "Todas las misiones de la historia de GTA 6 por capítulo, con una casilla para cada una, guías paso a paso y nombres sin spoilers hasta que los muestres.";
const PATH = PATHS.missions;

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // Gated on a chapter intro for every chapter, not on per-mission notes.
  indexable: missionsPageIsIndexable(getMissionGroups()).indexable,
});

export default function MissionsPage() {
  const manifest = getManifest();
  const missions = getMissionGroups();
  const withWalkthroughs = missionsWithPages(missions);

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        Misiones de GTA 6: lista completa y guías
      </h1>
      <p className="mt-2 text-sm text-muted">
        Las misiones de la historia, agrupadas por capítulo. El modo sin
        spoilers oculta los nombres hasta que marcas la misión o la muestras tú.
      </p>

      {/*
       * Why two numbers appear on this page.
       *
       * The list holds 101 missions and the counter says 91, because nine are
       * classified differently by different guides and one is optional, and
       * they are deliberately left out of the percentage rather than quietly
       * counted. Both figures are
       * right; without a line saying so they look like an error, which on a
       * completion site is the fastest way to lose a reader.
       */}
      <p className="mt-2 mb-5 text-sm text-muted">
        <strong className="text-ink">
          {missions.flatMap((chapter) => chapter.items).length} misiones en la lista,{" "}
          {
            missions
              .flatMap((chapter) => chapter.items)
              .filter((m) => m.requiredFor100 === true).length
          }{" "}
          cuentan para el 100%.
        </strong>{" "}
        La diferencia son{" "}
        {
          missions
            .flatMap((chapter) => chapter.items)
            .filter((m) => m.requiredFor100 === null).length
        }{" "}
        misiones que las guías clasifican de forma distinta: unas las llaman
        misiones de la historia y otras, encargos secundarios. Están en la lista
        y se pueden marcar, pero no entran en el porcentaje, en vez de contarlas
        a ojo.
      </p>

      {/* Walkthroughs first. Someone searching for a mission by name wants
          the guide, not a checkbox — and nothing else on the site linked to
          these pages, so they were unreachable except by URL. */}
      {withWalkthroughs.length > 0 ? (
        <section className="mb-8">
          <h2 className="text-section">
            Guías de cada misión
          </h2>
          <p className="mt-1 text-sm text-muted">
            Escritas paso a paso, con los momentos de la historia ocultos hasta
            que los muestres. Agrupadas por capítulo y numeradas en el orden en
            que se juegan.
          </p>

          <WalkthroughIndex entries={withWalkthroughs} />
        </section>
      ) : null}

      <TrackerControls />

      <Tracker
        allGroups={toSlimGroups(getAllGroups())}
        displayGroups={missions}
        collapseGroups
        lastVerified={formatDate(manifest.updatedAt)}
        emptyMessage="La lista de la historia todavía se está confirmando: vuelve más tarde"
      />

      {missions.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
          Todavía no hay misiones publicadas. Aparecen aquí a medida que se
          confirma cada una, así que nada de esta página es una suposición.
        </p>
      ) : null}

      <RelatedCategories categories={getCollectibleGroups()} />

      {/*
       * Why this is here at all.
       *
       * Researching player discussion in English, Russian and Chinese, the
       * dominant problem was not strategy — it was missions that will not
       * start or will not progress. Not one competitor mission guide addresses
       * it, and none of them names a game version anywhere on the page.
       *
       * We already document the waiting mechanics mission by mission, so this
       * is the part that joins them up: most "stuck" missions are a mission
       * waiting for a phone call or for in-game time to pass, and the rest
       * have known fixes.
       */}
      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Una misión no empieza o no avanza
        </h2>
        <p className="mt-2 text-muted">
          Casi nunca hay nada roto. Varias misiones no empiezan hasta que te
          llama un contacto, y algunas necesitan que pase tiempo en el juego,
          así que todavía no hay un marcador al que ir. Dormir adelanta el reloj,
          y a menudo puedes llamar tú al contacto en vez de esperar.
        </p>
        <dl className="mt-3 space-y-2 text-muted">
          <div>
            <dt className="font-medium text-ink">Primero, actualiza el juego</dt>
            <dd>
              La actualización 01.002.002 de Rockstar en PS5 y 1.0.2.2 en Xbox
              Series X|S corrige un fallo que dejaba a los jugadores esperando una
              llamada de la historia que nunca llegaba. Si la llamada no llegó,
              instálala antes de volver a cargar tu partida.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-ink">
              Reinicia la consola del todo, no la dejes en reposo
            </dt>
            <dd>
              El modo de reposo y Quick Resume pueden restaurar el estado roto
              junto con todo lo demás. Cierra el juego y reinicia la consola.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-ink">
              Carga una partida guardada a mano, no el autoguardado
            </dt>
            <dd>
              Un autoguardado puede arrastrar el bloqueo, así que vuelve a una
              partida guardada a mano de antes de la misión anterior. Por eso
              conviene guardar una por capítulo.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-ink">Mira el teléfono</dt>
            <dd>
              Puede que la misión esté esperando una llamada, un mensaje o un
              pago, y no algo que tengas que hacer en el mapa.
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-muted">
          Bloqueos reportados que aún no tienen solución: una de las primeras
          misiones del banco con Lucia que no avanza al salir del banco, el
          control que se queda en Lucia en el Capítulo 3 después del caso de
          personas desaparecidas de Kelly County, y Lucia esposada tras una
          detención cuando la pareja se ha separado en motos distintas. Si nada
          de lo anterior lo arregla, el soporte de Rockstar pide el nombre de la
          misión, tu plataforma y el punto exacto en que se queda parada.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Las misiones no se pueden repetir</h2>
        <p className="mt-2 text-muted">
          GTA 6 no tiene repetición de misiones, así que lo que esté ligado a una
          misión o a un capítulo se pierde en esa partida en cuanto lo pasas. La
          última misión es un punto sin retorno para todo lo que hayas dejado
          sin hacer.
        </p>
        <Link
          href="/que-se-puede-perder"
          className="mt-1.5 inline-block font-medium hover:text-accent"
        >
          Lo que puedes perderte, y cuánto respaldo tiene cada aviso →
        </Link>
      </section>

      <SubmitEvidence
        entityId="missions"
        entityName="la lista de misiones"
        path={PATH}
        contentVersion={manifest.contentVersion}
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={itemListJsonLd(TITLE, PATH, missions)} />
      <JsonLd data={pageGraphJsonLd([{ name: ui.nav.links.missions, path: PATH }])} />
    </Container>
  );
}
