import type { Metadata } from "next";
import Link from "next/link";

import { Faq } from "@/components/Faq";
import {
  LastVerified,
  MethodologySummary,
  SourceList,
} from "@/components/InfoSections";
import { PlatinumRoadmap } from "@/components/PlatinumRoadmap";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { JsonLd } from "@/components/JsonLd";
import { TrackerControls } from "@/components/Tracker";
import { Trophies } from "@/components/Trophies";
import {
  getAllGroups,
  getManifest,
  getMissionGroups,
  getRequiredMissionIds,
  getRequirementGroups,
  getSources,
  getTrophies,
  getTrophyEstimates,
  getTrophyXbox,
} from "@/lib/content";
import { trophiesPageIsIndexable } from "@/lib/indexable";
import { formatCount } from "@/lib/locale";
import { PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site-config";
import { TIER_LABEL, TIER_ORDER } from "@/lib/trophies";
import { displayName } from "@/lib/display-name";
import { requirementName } from "@/lib/requirement-copy";
import type { Requirement } from "@/lib/requirements";
import { fill, termWithGloss, ui } from "@/lib/ui";
import {
  genuinelyMissable,
  roadmapRows,
  trophySourceIds,
} from "@/lib/trophy-roadmap";
import type {
  RoadmapContent,
  RoadmapRow,
  TrophyWhere,
} from "@/lib/trophy-roadmap";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

/*
 * "Trofeos y logros" rather than one or the other.
 *
 * The two words are not synonyms in Spanish: PlayStation says "trofeos" and
 * Xbox says "logros", and this page covers both lists. The Spanish results
 * for this query pair them exactly that way, and the page would be invisible
 * to half the searches if it picked a side.
 */
const TITLE = "Trofeos y logros de GTA 6: los 55 y cómo conseguir el platino";
const DESCRIPTION =
  "Los 55 trofeos y logros de GTA 6, con cómo se consigue cada uno y una ruta al platino que lee tu propio seguimiento y te dice qué te falta. Sin dificultad ni tiempos inventados.";
const PATH = PATHS.trophies;

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: trophiesPageIsIndexable(getTrophies()).indexable,
});

/** "1 platino, 2 oro, 6 plata y 46 bronce" — Spanish joins the last with "y". */
function joinEs(parts: string[]): string {
  if (parts.length < 2) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

/*
 * The roadmap rows name what a trophy depends on with the English names the
 * content stores: a requirement ("Stunts Completed") or a category ("Meditation
 * Spots"), and the category guide link says "Guía de Meditation Spots". The
 * rows are built in a lib, so they are put into Spanish here, on the server,
 * before either component gets them. Names with no Spanish entry (Strangers &
 * Freaks) come back unchanged.
 */
const [GUIDE_LEAD, GUIDE_TAIL] =
  ui.trophies.roadmap.whereCategoryGuide.split("{name}");

function localiseGuide(where: TrophyWhere | null): TrophyWhere | null {
  if (where === null) return null;
  const { label } = where;
  if (
    GUIDE_LEAD === undefined ||
    GUIDE_TAIL === undefined ||
    !label.startsWith(GUIDE_LEAD) ||
    !label.endsWith(GUIDE_TAIL)
  ) {
    return where;
  }
  const name = label.slice(GUIDE_LEAD.length, label.length - GUIDE_TAIL.length);
  return {
    ...where,
    label: fill(ui.trophies.roadmap.whereCategoryGuide, {
      name: displayName(name),
    }),
  };
}

function localiseRows(
  rows: RoadmapRow[],
  requirements: ReadonlyMap<string, Requirement>,
): RoadmapRow[] {
  return rows.map((row) => {
    let dependsOn = row.dependsOn;
    const requirement =
      row.spec.kind === "counter" && row.spec.requirementId !== null
        ? requirements.get(row.spec.requirementId)
        : undefined;
    if (requirement) dependsOn = requirementName(requirement);
    else if (row.spec.kind === "group" && dependsOn !== null) {
      dependsOn = displayName(dependsOn);
    }

    return {
      ...row,
      dependsOn,
      where: localiseGuide(row.where),
      category: localiseGuide(row.category),
    };
  });
}

export default function TrophiesPage() {
  const manifest = getManifest();
  const trophies = getTrophies();
  const estimates = getTrophyEstimates();
  const xbox = getTrophyXbox();

  // Only what the trophy content cites. See trophySourceIds for why.
  const cited = trophySourceIds(trophies, estimates, xbox);
  const sources = getSources().filter((source) => cited.has(source.id));

  const content: RoadmapContent = {
    chapters: getMissionGroups(),
    requirementGroups: getRequirementGroups(),
    allGroups: getAllGroups(),
  };

  const active = trophies.filter((trophy) => trophy.status === "active");
  const hidden = active.filter((trophy) => trophy.hidden).length;
  const unknown = active.filter((trophy) => !trophy.requirement).length;

  const requirementsById = new Map(
    content.requirementGroups
      .flatMap((group) => group.requirements)
      .map((requirement) => [requirement.id, requirement] as const),
  );
  const rows = localiseRows(roadmapRows(trophies, content), requirementsById);
  const losable = genuinelyMissable(active, content);
  const disputed = active.filter(
    (trophy) => trophy.missable?.permanent === null,
  );

  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const timeClaims = estimates.filter((e) => e.kind === "platinum-time");
  const difficultyClaims = estimates.filter(
    (e) => e.kind === "platinum-difficulty",
  );

  /*
   * The same derivation the roadmap uses, rendered on the server so there is
   * something here for a reader who arrives from a search and has ticked
   * nothing. The roadmap above is the live version; this is the part that is
   * true for everybody.
   */
  const counters = rows.filter((row) => row.demand !== null);
  const freeWith100 = counters.filter(
    (row) => row.demand === "free-with-100" && !row.hidden,
  );
  const beyond100 = counters.filter((row) => row.demand === "beyond-100");
  const sameAs100 = counters.filter(
    (row) => row.demand === "same-as-100" && !row.hidden,
  );
  const linkedToStory = rows.filter(
    (row) => row.spec.kind === "mission" || row.spec.kind === "chapter",
  ).length;
  const unfollowed = rows.filter((row) => row.why !== null).length;

  const tierCounts = TIER_ORDER.map((tier) => ({
    tier,
    count: active.filter((trophy) => trophy.tier === tier).length,
  })).filter((entry) => entry.count > 0);

  const faq = [
    {
      q: "¿Cuántos trofeos tiene GTA 6?",
      a:
        `${active.length}: un platino, dos de oro, seis de plata y 46 de bronce. ` +
        `${hidden} están ocultos en el juego, así que la lista no dice cuáles ` +
        "son hasta que los consigues. Tres listas publicadas por separado " +
        "coinciden en todos los nombres y en todas las categorías.",
    },
    {
      q: "¿Cómo se llama el trofeo de platino de GTA 6?",
      a:
        "Vice Got a Price! Se consigue al tener todos los demás trofeos, así " +
        "que no es algo que busques directamente: se marca solo cuando ya " +
        `tienes los otros ${active.length - 1}.`,
    },
    {
      q: "¿Necesito el 100% para el platino de GTA 6?",
      a:
        "Sí, pero el 100% por sí solo no basta. Un trofeo de oro, A Long " +
        "Road, se da por llegar al 100%, y el platino necesita todos los " +
        `trofeos, ese incluido. ${beyond100.length} trofeos piden más que la ` +
        "lista oficial, así que aún te quedará trabajo cuando la lista marque " +
        "el 100%.",
    },
    {
      q: "¿Cuánto se tarda en platinar GTA 6?",
      a:
        timeClaims.length > 0
          ? "No publicamos una cifra propia, porque aquí nadie ha terminado " +
            "el juego. Dos guías dicen unas 200 horas. Ninguna muestra cómo " +
            "lo calculó, las dos cifras coinciden exactamente (así que puede " +
            "que no sean independientes), y una de las dos vende servicios " +
            "para completar GTA 6, a los que un número grande ayuda. Toma " +
            "esas 200 horas como un rumor con un número redondo al lado."
          : "Ninguna fuente que tengamos publica una cifra, así que nosotros " +
            "tampoco.",
    },
    {
      q: "¿Qué tan difícil es el platino de GTA 6?",
      a:
        "Nadie ha publicado una nota que nosotros repetiríamos. Una guía le " +
        "pone un 4 sobre 10 sin explicar qué significa esa escala. Otra dice " +
        "que no hay ninguna barrera de habilidad y que toda la lista es " +
        "tiempo, no dificultad. No hay trofeos ligados al nivel de " +
        "dificultad, y todos se consiguen sin conexión.",
    },
    {
      q: "¿Qué trofeos de GTA 6 se pueden perder?",
      a:
        losable.length === 0
          ? "Ninguno, con las pruebas que tenemos. Un trofeo, Positive " +
            "Mental Attitude, tiene una afirmación en contra, y dos guías se " +
            "contradicen directamente sobre si se sostiene, así que lo " +
            "anotamos como en disputa en vez de poner un aviso. Hacer la " +
            "meditación del Capítulo 1 es seguro en los dos casos, así que " +
            "hazla y lo tienes cubierto."
          : `${losable.length}. Cada uno tiene una afirmación de más de una ` +
            "guía de que se pierde para siempre cuando pasa una fecha límite.",
    },
    {
      q: "¿Hay trofeos online o de DLC en GTA 6?",
      a: xbox
        ? "No. Los 55 se consiguen en un jugador. Ninguno necesita GTA " +
          "Online, no hay contenido descargable de por medio y no hay nivel " +
          "de dificultad que elegir."
        : "Todavía no tenemos una fuente para esto.",
    },
    {
      q: "¿Cuántos logros tiene GTA 6 en Xbox?",
      a: xbox
        ? `${xbox.achievements}, que suman ${formatCount(xbox.gamerscore)} de Gamerscore. ` +
          "En Xbox no hay platino: el equivalente es un logro Mítico que vale " +
          "0 de Gamerscore, así que lo máximo que puedes sumar son 1000 en " +
          "cualquiera de las dos plataformas."
        : "Todavía no tenemos una fuente para la lista de Xbox.",
    },
    {
      q: "¿Se pueden repetir las misiones en GTA 6?",
      a:
        "No, y por eso aquí el orden de los trofeos importa más que en los " +
        "GTA anteriores. Una misión que falles o te saltes se pierde en esa " +
        "partida, así que los avisos de este sitio hablan de misiones mucho " +
        "más a menudo que de trofeos.",
    },
    {
      q: "¿Cuál es la forma más fácil de seguir los trofeos de GTA 6?",
      a:
        "Marca los trofeos en esta página y se guardan en tu navegador. La " +
        "ruta de arriba junta esas marcas con tu avance en las misiones y " +
        "con las cantidades que pones en la lista del 100%, y te dice qué te " +
        "falta para cada trofeo que aún no tienes.",
    },
  ];

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">Trofeos y logros de GTA 6</h1>
      <p className="mt-2 text-sm text-muted">
        Los {active.length} trofeos, con cómo se consigue cada uno. Se siguen
        por separado: conseguir trofeos no mueve tu cifra del 100%, y los{" "}
        {hidden} que están ocultos siguen tapados hasta que los muestres.
      </p>

      {/* The block a trophy-guide reader looks for first. Ours differs from
          the convention in one way that matters: difficulty and time say who
          claimed them rather than printing a number as though we measured it. */}
      <dl className="mt-5 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2">
        <Fact label="Trofeos">
          {active.length} ·{" "}
          {joinEs(
            tierCounts.map(
              (entry) =>
                `${entry.count} ${TIER_LABEL[entry.tier].toLowerCase()}`,
            ),
          )}
        </Fact>
        <Fact label="Ocultos en el juego">
          {hidden}, tapados aquí hasta que los muestres
        </Fact>
        <Fact label="Trofeos online o de DLC">
          {xbox?.allOffline
            ? "Ninguno: los 55 son de un jugador"
            : ui.common.unknown}
        </Fact>
        <Fact label="Xbox">
          {xbox
            ? `${xbox.achievements} logros, ${formatCount(xbox.gamerscore)} de Gamerscore, sin platino`
            : "Todavía sin fuente"}
        </Fact>
        <Fact label="Se pueden perder de verdad">
          {losable.length === 0 ? "Ninguno" : losable.length}
          {disputed.length > 0
            ? ` · ${disputed.length} en disputa, sin aviso`
            : ""}
        </Fact>
        <Fact label="Nivel de dificultad">
          Ninguno nuestro.{" "}
          {difficultyClaims.length > 0
            ? `${difficultyClaims.length} guías no se ponen de acuerdo: mira más abajo`
            : "Ninguna fuente publica uno"}
        </Fact>
        <Fact label="Tiempo hasta el platino">
          Ninguno nuestro.{" "}
          {timeClaims.length > 0
            ? "Dos guías dicen unas 200 horas, y ninguna muestra sus cuentas"
            : "Ninguna fuente publica uno"}
        </Fact>
        {/* Derived as the complement of `unfollowed` so this can never
            disagree with the roadmap's own "nothing here can follow" count. */}
        <Fact label="Lo que esta página sigue por ti">
          {active.length - unfollowed} de los {active.length} están unidos a tu
          propio progreso
        </Fact>
      </dl>

      <div className="mt-6">
        <TrackerControls />
      </div>

      <PlatinumRoadmap
        rows={rows}
        requirementGroups={content.requirementGroups}
        requiredMissionIds={getRequiredMissionIds()}
      />

      <h2 className="mt-10 text-section">
        Los {active.length} trofeos de GTA 6 y cómo se consiguen
      </h2>
      <p className="mt-2 mb-4 text-sm text-muted">
        Marca uno y se guarda en este navegador. Muestra un trofeo oculto solo
        si no te importa saberlo: casi todos son momentos de la historia. Los
        nombres se quedan en inglés porque es como los publican las tres listas
        que usamos; no hemos visto los nombres españoles del juego y no vamos a
        inventarlos.
      </p>
      {/* Rows rather than the content bundle: the list needs each trophy's
          links and caveats, not 101 missions in the browser. */}
      <Trophies trophies={trophies} rows={rows} />

      <section className="mt-10 text-sm">
        <h2 className="text-section">
          Qué trofeos vienen con el 100% y cuáles no
        </h2>
        <p className="mt-2 text-muted">
          Seguimos los 35 requisitos oficiales y los {active.length} trofeos
          como sistemas separados, así que podemos comparar lo que pide cada
          uno. {counters.length} trofeos se cuentan con un requisito que la
          lista oficial ya mide. Esa comparación es una cuenta entre dos
          números publicados, no una afirmación sobre el juego, y los dos
          números están uno al lado del otro en cada fila de arriba para que lo
          compruebes.
        </p>

        <h3 className="mt-4 font-semibold text-ink">
          {freeWith100.length + sameAs100.length} que consigues de camino al
          100%
        </h3>
        <p className="mt-1 text-muted">
          Estos piden lo mismo que la lista o menos, así que ir al 100% los
          recoge sin que tengas que desviarte.
        </p>
        <ul className="mt-2 space-y-1 text-muted">
          {[...freeWith100, ...sameAs100].map((row) => (
            <li key={row.trophyId}>
              <span className="font-medium text-ink">{row.name}</span> —{" "}
              {row.requirement} El trofeo pide {row.ask}; el 100% pide{" "}
              {row.hundredAsk}.
            </li>
          ))}
        </ul>

        <h3 className="mt-4 font-semibold text-ink">
          {beyond100.length} que piden más que el 100%
        </h3>
        <p className="mt-1 text-muted">
          Llegar al 100% no te dará estos. Son la razón de que una partida para
          el platino sea más larga que una para el 100%.
        </p>
        <ul className="mt-2 space-y-1 text-muted">
          {beyond100.map((row) => (
            <li key={row.trophyId}>
              <span className="font-medium text-ink">{row.name}</span> —{" "}
              {row.requirement}{" "}
              {row.hundredAsk
                ? `El trofeo pide ${row.ask}; el 100% solo pide ${row.hundredAsk}.`
                : "No está en la lista oficial."}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-section">¿Cuánto se tarda en platinar GTA 6?</h2>
        <p className="mt-2 text-muted">
          No publicamos una cifra, porque nadie de aquí ha terminado el juego y
          un tiempo de finalización es justo el número con el que planearías
          una semana. Dos guías sí publican uno. Esto es lo que dice cada una, y
          por qué no lo repetimos como un hecho.
        </p>
        <ClaimList claims={timeClaims} sourceById={sourceById} />
        <p className="mt-3 text-muted">
          Las dos acaban en el mismo 200 redondo, ninguna muestra un registro
          de horas ni un método, y como las cifras coinciden exactamente puede
          que no sean dos cálculos independientes. Lo que sí podemos decirte
          está respaldado: los{" "}
          <Link href={PATHS.completion} className="text-accent hover:underline">
            35 requisitos
          </Link>{" "}
          y sus objetivos exactos, cuáles has cumplido ya y qué trofeos te
          quedan.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-section">
          ¿Qué tan difícil es el platino de GTA 6?
        </h2>
        <p className="mt-2 text-muted">
          Aquí tampoco hay una nota, y las dos guías que lo tratan no se ponen
          de acuerdo ni en el tipo de respuesta, y mucho menos en la respuesta.
        </p>
        <ClaimList claims={difficultyClaims} sourceById={sourceById} />
        <p className="mt-3 text-muted">
          Hay algo en lo que sí coinciden y vale la pena saber: ningún trofeo
          depende del nivel de dificultad, y ninguno necesita jugar en línea. Lo
          que te cueste el platino se mide en horas, no en habilidad.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-section">
          ¿Qué trofeos de GTA 6 se pueden perder?
        </h2>
        <p className="mt-2 text-muted">
          {losable.length === 0
            ? `Ninguno de los ${active.length} está reportado como que se pueda perder de verdad.`
            : `${losable.length} están reportados como que se pueden perder de verdad.`}{" "}
          {disputed.length > 0
            ? `${disputed.length === 1 ? "Uno está" : `${disputed.length} están`} en disputa. Dos guías se contradicen directamente sobre si hace falta una meditación del Capítulo 1 para Positive Mental Attitude, y ninguna lo ha mostrado jugando. Hacer esa meditación es seguro con las dos lecturas y no cuesta nada, así que ese es el consejo.`
            : ""}
        </p>
        <p className="mt-2 text-muted">
          Hay algo con lo que tenemos cuidado: un trofeo no se puede perder
          solo porque algo de lo que depende lleve un aviso. Child&rsquo;s Play
          lleva uno —falla del todo si muere la persona equivocada, y las
          misiones no se pueden repetir— y un trofeo oculto depende de
          terminarla. Pero las dos guías que lo mencionan dicen también que{" "}
          {termWithGloss("retryCheckpoint")} te devuelve al objetivo, así que la
          misión se puede recuperar y el trofeo no corre peligro. Un contador
          tampoco puede hacer que un trofeo se pierda: perder una oportunidad de
          sumar a una cuenta no es lo mismo que quedarse sin poder alcanzarla.
        </p>
        <Link
          href={PATHS.missables}
          className="mt-1.5 inline-block font-medium hover:text-accent"
        >
          La lista completa de lo que puedes perder →
        </Link>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-section">
          ¿Qué trofeos están ligados a la historia?
        </h2>
        <p className="mt-2 text-muted">
          {linkedToStory} se consiguen al terminar una misión concreta o un
          capítulo entero, y cada uno enlaza directo a la guía de esa misión.
          Los emparejamos desde el propio texto del trofeo con la misión de ese
          nombre, así que el enlace no puede separarse del texto. Como son
          momentos de la historia, casi todos son trofeos ocultos, y el enlace
          solo aparece cuando muestras la fila.
        </p>
        <p className="mt-2 text-muted">
          Cinco trofeos ocultos te piden terminar la última misión de un
          personaje concreto. Esos no los enlazamos, y ninguna guía que leímos
          los resuelve tampoco. Nuestra lista de misiones dice claramente que el
          orden puede cambiar entre partidas, así que no podemos saber cuál es
          la última leyéndola, y mandarte a la misión equivocada te costaría el
          trofeo que viniste a consultar.
        </p>
        <Link
          href={PATHS.missions}
          className="mt-1.5 inline-block font-medium hover:text-accent"
        >
          Todas las misiones, capítulo por capítulo →
        </Link>
      </section>

      {xbox ? (
        <section className="mt-8 text-sm">
          <h2 className="text-section">Los logros de GTA 6 en Xbox</h2>
          <p className="mt-2 text-muted">
            Xbox Series X y S tienen los mismos {xbox.achievements} como
            logros, y suman {formatCount(xbox.gamerscore)} de Gamerscore.{" "}
            {xbox.platinumEquivalent} Todos los nombres y todas las condiciones
            de esta página valen para las dos plataformas, así que la ruta y el
            seguimiento funcionan igual en cualquiera.
          </p>
          <p className="mt-2 text-muted">
            No ponemos el valor en Gamerscore de cada logro. No los hemos leído
            en una consola nosotros, y copiar 55 números de la tabla de otra
            web sería quedarnos con su trabajo y no citar un dato.{" "}
            {joinEs(
              xbox.sources.map((id) => sourceById.get(id)?.name ?? id),
            )}{" "}
            publican los valores uno a uno si los necesitas.
          </p>
        </section>
      ) : null}

      <section className="mt-8 text-sm">
        <h2 className="text-section">Por qué algunos trofeos no dicen nada</h2>
        <p className="mt-2 text-muted">
          {unknown} de los {active.length} solo muestran una frase de adorno en
          el juego, y ninguna fuente que leímos dice qué los activa de verdad.
          En vez de adivinarlo, esas filas lo dicen. Se irán rellenando a medida
          que se confirmen las condiciones. En total, {unfollowed} trofeos no
          tienen nada que este sitio pueda contar: esos, y las hazañas únicas
          como robar una joyería sin que te vean, que o las has hecho o no.
        </p>
        <p className="mt-2 text-muted">
          La categoría y el nombre de cada trofeo de aquí están respaldados por
          tres listas independientes. Las condiciones de cada uno no siempre:
          cuando las fuentes no coinciden, la fila lleva una etiqueta de
          «{ui.badge.conflict}» con el detalle.
        </p>
      </section>

      <Faq path={PATH} entries={faq} heading="Preguntas sobre los trofeos de GTA 6" />

      <SourceList sources={sources} />

      <p className="mt-8 text-sm">
        <Link href={PATHS.completion} className="font-medium hover:text-accent">
          Sigue los 35 requisitos oficiales del 100% →
        </Link>
      </p>

      <SubmitEvidence
        entityId="trophies"
        entityName="la lista de trofeos"
        path={PATH}
        contentVersion={manifest.contentVersion}
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: ui.nav.links.trophies, path: PATH },
        ])}
      />
      {active.length > 0 ? (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: TITLE,
            url: absoluteUrl(PATH),
            numberOfItems: active.length,
            // Hidden trophies are story spoilers, so they stay out of search
            // results for the same reason they stay covered on the page.
            itemListElement: active
              .filter((trophy) => !trophy.hidden)
              .map((trophy, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: trophy.name,
              })),
          }}
        />
      ) : null}
    </Container>
  );
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-surface p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}

/**
 * Somebody else's number, with their name on it.
 *
 * Every claim renders its basis and its weakness together. Printing the figure
 * without both is how a borrowed guess turns into a fact over a few redesigns.
 */
function ClaimList({
  claims,
  sourceById,
}: {
  claims: readonly {
    label: string;
    sourceId: string;
    basis: string;
    weakness: string;
  }[];
  sourceById: Map<string, { name: string; url: string }>;
}) {
  if (claims.length === 0) return null;

  return (
    <ul className="mt-3 space-y-2">
      {claims.map((claim) => {
        const source = sourceById.get(claim.sourceId);
        return (
          <li
            key={`${claim.sourceId}-${claim.label}`}
            className="rounded-card border border-line bg-surface p-3"
          >
            <p className="font-semibold text-ink">
              {claim.label}
              <span className="font-normal text-muted">
                {" — "}
                {source ? source.name : claim.sourceId}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted">{claim.basis}</p>
            <p className="mt-1 text-xs text-muted">
              <span className="font-semibold text-ink">Por qué dudamos: </span>
              {claim.weakness}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
