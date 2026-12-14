import type { Metadata } from "next";
import Link from "next/link";

import {
  LastVerified,
  MethodologySummary,
  SourceList,
} from "@/components/InfoSections";
import { CompletionStrategyPanel } from "@/components/CompletionStrategy";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { Requirements } from "@/components/Requirements";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { buildStrategy, storyDeadlines } from "@/lib/completion-strategy";
import {
  getAllGroups,
  getManifest,
  getMissables,
  getRequiredMissionIds,
  getRequirementGroups,
  getSources,
} from "@/lib/content";
import { requirementsPageIsIndexable } from "@/lib/indexable";
import { PATHS, requirementPath } from "@/lib/paths";
import { requirementName } from "@/lib/requirement-copy";
import { requirementSlug } from "@/lib/requirements";
import { buildPageMetadata } from "@/lib/seo";
import { ui } from "@/lib/ui";
import {
  itemListNode,
  listId,
  pageGraphJsonLd,
} from "@/lib/structured-data";
import { Container } from "@/components/Container";
import { ExploreLinks } from "@/components/ExploreLinks";

/*
 * "Completar GTA 6 al 100%" is the phrasing the Spanish results use, and it
 * is a verb phrase where the English title is a noun phrase. No count in the
 * title: the number of requirements is data, and a title that hardcodes 35
 * is a title that goes stale without anything failing.
 */
/*
 * Trimmed from "...y lista de seguimiento" to "...y cómo seguirlos", which
 * takes it from 68 characters to 62. The full title budget a search result
 * shows is 65, and this is the site's flagship page, so it is the last one
 * that should be getting clipped mid-phrase.
 */
const TITLE =
  "Completar GTA 6 al 100%: todos los requisitos y cómo seguirlos";
const DESCRIPTION =
  "Todos los requisitos para completar GTA 6 al 100%, con la cantidad exacta que pide cada uno, cuántos hay en total y un seguimiento que recuerda por dónde vas en cada uno.";
const PATH = PATHS.completion;

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: requirementsPageIsIndexable(getRequirementGroups()).indexable,
});

export default function RequirementsPage() {
  const manifest = getManifest();
  const groups = getRequirementGroups();
  const sources = getSources();

  const total = groups.reduce(
    (acc, group) =>
      acc + group.requirements.filter((r) => r.status === "active").length,
    0,
  );

  const requiredMissionIds = getRequiredMissionIds();

  /*
   * The planning view, derived from the same 35 and changing none of them.
   *
   * `buildStrategy` only reads `required` and `totalAvailable` and sorts;
   * `storyDeadlines` crosses the missable claims with the missions the story
   * requirement depends on, which is the only place a missable claim touches
   * one of the 35 — no item in any requirement-tracked category is missable.
   */
  const strategy = buildStrategy(groups, getAllGroups());
  const deadlines = storyDeadlines(getMissables(), requiredMissionIds);

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        Mira tu progreso del 100% en GTA 6 antes de que el juego te lo muestre
      </h1>
      {/* Plain words, short sentences. This is the page most people land on,
          and the old version explained our sourcing policy before it
          explained what the page was for. */}
      <p className="mt-2 text-sm text-muted">
        {total > 0
          ? `Cada una de las ${total} cosas que GTA 6 cuenta para el 100%, y cuántas necesitas de cada una. Márcalas a medida que avanzas. Tu progreso se guarda en este navegador, sin cuenta.`
          : "La lista completa de lo que GTA 6 cuenta para el 100%, y cuántas necesitas de cada cosa. Publicamos un requisito cuando varias guías coinciden en él."}
      </p>

      <p className="mt-2 mb-5 text-sm text-muted">
        El juego esconde su propia lista del 100% hasta que terminas la
        historia, así que mientras juegas no hay nada dentro del juego con lo
        que medirte. Todo lo que haces cuenta igual. Esto es un sitio donde
        llevar la cuenta hasta entonces.{" "}
        <Link
          href={PATHS.stuckAt99}
          className="font-medium hover:text-accent"
        >
          ¿Ya casi al final?
        </Link>
      </p>

      <CompletionStrategyPanel
        strategy={strategy}
        deadlines={deadlines}
        total={total}
      />

      <h2 className="mt-10 text-section">La lista completa</h2>
      <p className="mt-1 mb-4 text-sm text-muted">
        Los {total} requisitos, agrupados como los agrupa el juego. Ve
        marcando: las cantidades se guardan en este navegador.
      </p>

      <Requirements groups={groups} requiredMissionIds={requiredMissionIds} />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Por qué aquí no hay un porcentaje único
        </h2>
        <p className="mt-2 text-muted">
          El juego le da un peso distinto a cada requisito por dentro, y ese
          reparto no está confirmado. Mostrar un único porcentaje mezclado
          significaría inventarnos esos pesos, así que esta página te dice
          cuántos requisitos has cumplido y por dónde vas en cada uno. Cuando
          se ha publicado que un grupo vale una parte del completado, lo
          mostramos como lo que es —un dato reportado— y no lo usamos para
          nada más.
        </p>
      </section>

      <SourceList sources={sources}>
        <p className="mt-2 text-muted">
          Los requisitos de aquí se contrastan con las fuentes publicadas de
          abajo, y cada uno lleva cuántas coinciden. Varias de estas son listas
          de la semana del lanzamiento que bien pueden estar repitiéndose entre
          ellas, así que que coincidan no es lo mismo que una confirmación
          independiente, y no lo presentamos como tal. Lo que hayamos
          confirmado en el juego desde entonces lo dice en su fila.
        </p>
      </SourceList>

      <p className="mt-8 text-sm">
        <Link
          href={PATHS.missions}
          className="font-medium hover:text-accent"
        >
          Sigue las misiones de la historia una a una →
        </Link>
      </p>

      <SubmitEvidence
        entityId="requirements"
        entityName="los requisitos del 100%"
        path={PATH}
        contentVersion={manifest.contentVersion}
      />

      <ExploreLinks heading="Más guías para el 100%" links={MORE_GUIDES} />
      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      {/*
        The flagship page's graph: the WebPage, its breadcrumb, and the 35
        requirements as a list whose entries point at their own pages.

        The hand-written ItemList this replaces was assembled inline and had
        two problems beyond being a loose object. It set `url` on the list
        rather than `item` on the entries, so all 35 claimed to be the page
        they were listed on; and it was guarded by `total > 0` while the
        breadcrumb beside it was not, so an empty content bundle produced one
        script and not the other. `itemListNode` returns null on an empty
        list and `pageGraphJsonLd` drops it, which is the same rule in one
        place instead of a condition somebody has to remember.
      */}
      <JsonLd
        data={pageGraphJsonLd([{ name: ui.nav.links.official100, path: PATH }], {
          description: DESCRIPTION,
          dateModified: manifest.updatedAt,
          mainEntity: [
            itemListNode(
              listId(PATH),
              TITLE,
              groups
                .flatMap((group) => group.requirements)
                .filter((requirement) => requirement.status === "active")
                .map((requirement) => ({
                  name: requirementName(requirement),
                  url: requirementPath(requirementSlug(requirement.id)),
                })),
            ),
          ],
        })}
      />

      {/* Drawn from what the page already says, in the wording people
          search. The component emits the matching FAQPage markup. */}
      <Faq path={PATH}
        entries={[
          {
            q: "¿Cuántos requisitos hay para el 100% en GTA 6?",
            a: `${total}. Cubren la historia y las tareas opcionales, los totales de robos y de reventa, la exploración y las actividades, y las cuentas de descubrimiento de vehículos, animales y armas.`,
          },
          {
            q: "¿Tengo que hacer todo lo que hay en el juego?",
            a: "No, y aquí es donde más gente se equivoca. La mayoría de los requisitos piden una parte de una categoría y no toda, así que casi en todas hay de sobra. Cada página de requisito te muestra la diferencia entre lo que existe y lo que de verdad necesitas.",
          },
          {
            q: "¿Cuándo aparece la lista del 100% en el juego?",
            a: "Cuando terminas la historia. Todo lo que hagas antes cuenta igual para ella; lo único es que no puedes abrir la lista hasta el final. Por eso seguirla aquí sirve mientras juegas.",
          },
          {
            q: "¿Por qué no hay un porcentaje en esta página?",
            a: "El juego decide cuánto vale cada requisito y nadie ha averiguado esos valores. Un porcentaje sería una suposición, así que mostramos cuentas claras en su lugar.",
          },
          {
            q: "¿El 100% es lo mismo que el trofeo de platino?",
            a: "No. La lista del juego, nuestro catálogo Atlas y los 55 trofeos son tres cuentas distintas que no se suman entre ellas, y por eso las mantenemos separadas.",
          },
          {
            q: "¿Necesito una cuenta para guardar mi progreso?",
            a: "No. Tus marcas se guardan en este navegador, en la partida que tengas abierta, y no se nos envía nada.",
          },
        ]}
      />
    </Container>
  );
}

/* Guides the link audit found too few pages pointing at. */
const MORE_GUIDES = [
  {
    href: PATHS.trueCompletion,
    label: "100% oficial vs. completado real",
    note: "Qué significa cada cifra y qué queda fuera del contador.",
  },
  {
    href: PATHS.whatNext,
    label: "Qué hacer ahora",
    note: "Tu siguiente paso según tu progreso, empezando por lo que se pierde.",
  },
  {
    href: PATHS.cardsMostValuable,
    label: "Las cartas más valiosas",
    note: "Por cuánto se venden las repetidas en la casa de empeños.",
  },
  {
    href: PATHS.catalogue,
    label: "Vehículos, animales y armas",
    note: "Cuántos hay y cuántos pide de verdad cada requisito.",
  },
];
