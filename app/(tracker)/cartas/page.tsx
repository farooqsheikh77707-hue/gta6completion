import type { Metadata } from "next";
import Link from "next/link";

import { CardPlanner } from "@/components/CardPlanner";
import { CardSetGrid } from "@/components/CardSetGrid";
import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LandmarkPhoto } from "@/components/LandmarkPhoto";
import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { getCards, getManifest, getRequirementGroups } from "@/lib/content";
import { cardTotals, trophyPlan } from "@/lib/cards";
import { cardSetPath, PATHS, PENDING_PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import { ui } from "@/lib/ui";
import {
  itemListNode,
  listId,
  pageGraphJsonLd,
} from "@/lib/structured-data";

/**
 * The card hub: what the collection actually asks of you, then every set.
 *
 * Deliberately a separate URL from /collectibles/collectible-card-sets rather
 * than a replacement for it. That page answers "what are the eighteen sets and
 * which can I skip", which is the question the 100% requirement poses, and it
 * keeps its rankings in search. This one answers "where is each of the 480
 * cards", which is a different search and a different job. Each links to the
 * other.
 */

const REQUIRED_SETS = 15;
const TROPHY_SETS = 3;

const PATH = PATHS.cards;

function title(cards: number): string {
  return `Las ${cards} cartas coleccionables de GTA 6: ubicaciones y lista`;
}

export async function generateMetadata(): Promise<Metadata> {
  const totals = cardTotals(getCards().sets);

  return buildPageMetadata({
    title: title(totals.cards),
    description:
      `Dónde encontrar cada una de las ${totals.cards} cartas coleccionables de GTA 6, ` +
      `en los ${totals.sets} sets. Cada ubicación dice cuántas guías coinciden en ella, ` +
      `y para el 100% solo necesitas ${REQUIRED_SETS} sets.`,
    path: PATH,
    // Earns indexing on its own: 480 locations, each one credited.
    indexable: totals.cards > 0,
  });
}

export default async function CardsHubPage() {
  const cards = getCards();
  const manifest = getManifest();
  const totals = cardTotals(cards.sets);
  const trophy = trophyPlan(cards.sets, TROPHY_SETS);

  const requirement = getRequirementGroups()
    .flatMap((group) => group.requirements)
    .find((each) => each.id === "r-card-sets" && each.status === "active");

  const faq = [
    {
      q: "¿Cuántas cartas coleccionables hay en GTA 6?",
      a:
        `Hay ${totals.cards} cartas repartidas en ${totals.sets} sets. No necesitas todas: ` +
        `el 100% te pide terminar ${REQUIRED_SETS} sets, y eso se puede hacer con 372 cartas ` +
        `si te saltas los correctos.`,
    },
    {
      q: "¿Qué sets de cartas puedo saltarme?",
      a:
        "Tres de los dieciocho. Cinco sets tienen 36 cartas cada uno, los más grandes que hay, " +
        "así que termina dos cualesquiera de esos cinco y deja los otros tres. Los trece sets " +
        "restantes hay que hacerlos por cualquier camino que elijas.",
    },
    {
      q: "¿Puedo vender una carta sin perder progreso?",
      a:
        "Sí. Vender un duplicado en una casa de empeños mantiene el crédito " +
        "en tu colección y encima te pagan por la carta. También hay una tarea de exploración, " +
        "Pawn a Collectible Card, que pide vender exactamente una carta y ningún set terminado.",
    },
    {
      q: "¿Se puede perder alguna carta coleccionable?",
      a:
        totals.missable === 0
          ? "No se sabe de ninguna carta que se pueda perder para siempre."
          : `${totals.missable === 1 ? "Hay una carta" : `Hay ${totals.missable} cartas`} en riesgo. ` +
            `Cuatro están en sitios que se cierran durante la historia, pero tres de esas cuatro ` +
            `aparecen en otro lugar después, así que en realidad solo ${totals.missable} se ` +
            `pueden perder en esa partida.`,
    },
    {
      q: "¿Cómo sabéis dónde están las cartas?",
      a:
        `Cada ubicación se ha recopilado de guías publicadas y se acredita en la propia carta. ` +
        `${totals.threePlus} de las ${totals.cards} las describen igual tres guías o más, ` +
        `${totals.two} las describen dos y ${totals.one}, una sola. ${totals.conflicts} están ` +
        `en disputa, y esas lo dicen en vez de que elijamos un bando.`,
    },
  ];

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        Las {totals.cards} cartas coleccionables de GTA 6
      </h1>
      <p className="mt-2 text-sm text-muted">
        Dónde está cada carta, cuántas guías coinciden en ella y qué sets
        puedes saltarte. Para el 100% necesitas {REQUIRED_SETS} de los{" "}
        {totals.sets} sets, no las {totals.cards} cartas.
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Cartas localizadas" value={String(totals.cards)} />
        <Stat label="Sets" value={String(totals.sets)} />
        <Stat
          label="Sets que pide el 100%"
          value={String(requirement?.required ?? REQUIRED_SETS)}
        />
        <Stat
          label="Cartas por la ruta corta"
          value="372"
          note="saltándote tres de los cinco sets más grandes"
        />
      </dl>

      {/*
        How well attested the whole dataset is, in one line, before any of it
        is used. A reader deciding whether to trust 480 locations should not
        have to tap into a card to find out that 97 of them rest on a single
        guide.
      */}
      <div className="mt-4 rounded-card border border-line bg-surface-2 p-4 text-sm">
        <h2 className="font-semibold text-ink">¿Qué respaldo tiene esto?</h2>
        <p className="mt-1 text-muted">
          {totals.threePlus} de las {totals.cards} ubicaciones las describen
          igual tres guías o más, {totals.two} las describen dos y{" "}
          {totals.one}, una sola. {totals.conflicts} están en disputa y
          muestran los dos sitios reportados. Aquí no decimos de nada que esté
          confirmado: que varias guías coincidan no es que varias personas lo
          hayan comprobado, y desde fuera no podemos saber cuál de las dos
          cosas pasó.
        </p>
      </div>

      {/* The guide tells readers to search indoors and that duplicates sell at
          pawn shops. These are what those two sentences look like. */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <LandmarkPhoto
          place="place-cipher-mall"
          context="buscar cartas en las tiendas"
        />
        <LandmarkPhoto
          place="place-pawn-and-gun"
          context="vender las cartas repetidas"
        />
      </div>

      <CardPlanner sets={cards.sets} required={REQUIRED_SETS} />

      {/*
        The trophy, stated as two named sets plus a choice.

        The first version of this listed every set at or below the boundary and
        read "the smallest are these 12, of which any 3 will do" — true, and a
        wall of twelve links. Two sets really are the smallest; the third is
        any one of the ten that tie, which belongs behind a disclosure rather
        than in the sentence.
      */}
      <section className="mt-10">
        <h2 className="text-section">El trofeo más rápido</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Don&rsquo;t Touch My Deck pide {TROPHY_SETS} sets terminados, y todos
          cuentan igualmente para los {REQUIRED_SETS} que necesitas. Los más
          baratos son{" "}
          {trophy.definite.map((set, index) => (
            <span key={set.slug}>
              {index > 0 ? (index === trophy.definite.length - 1 ? " y " : ", ") : ""}
              <Link
                href={cardSetPath(set.slug)}
                className="text-accent hover:underline"
              >
                {set.name}
              </Link>{" "}
              ({set.cards} cartas)
            </span>
          ))}
          {trophy.choice.length > 0 ? (
            <>
              , y luego{" "}
              {trophy.chooseFromChoice === 1
                ? "uno cualquiera"
                : `${trophy.chooseFromChoice} cualesquiera`}{" "}
              de los {trophy.choice.length} sets de {trophy.choice[0].cards}
            </>
          ) : null}
          . Son{" "}
          <strong className="font-semibold text-ink">
            {trophy.cards} cartas
          </strong>{" "}
          para un trofeo, y cada una cuenta también para el 100%.
        </p>

        {trophy.choice.length > 0 ? (
          <details className="mt-3 rounded-card border border-line bg-surface p-3 text-sm">
            <summary className="cursor-pointer font-medium text-ink">
              Los {trophy.choice.length} sets de {trophy.choice[0].cards} cartas
            </summary>
            <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-muted">
              {trophy.choice.map((set) => (
                <li key={set.slug}>
                  <Link
                    href={cardSetPath(set.slug)}
                    className="text-accent hover:underline"
                  >
                    {set.name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <CardSetGrid sets={cards.sets} required={REQUIRED_SETS} />

      <section className="mt-10">
        <h2 className="text-section">Atajos que vale la pena tener</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          <ShortcutCard
            href={PATHS.cardsSafeCodes}
            title="Cartas en cajas fuertes"
            blurb={`${totals.safeCodes} códigos publicados, y las demás cartas con candado que necesitan uno.`}
          />
          <ShortcutCard
            href={PATHS.cardsMissable}
            title="Cartas que puedes perder"
            blurb="Los cuatro sitios con fecha límite, y cuáles tres vuelven a aparecer después."
          />
          <ShortcutCard
            href={PATHS.cardsMostValuable}
            title="Los duplicados más caros"
            blurb={`Lo que paga una casa de empeños, para las ${totals.withPrice} cartas con una cifra publicada.`}
          />
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-section">De dónde salen estas ubicaciones</h2>
        {/* cards.provenance comes from the content files and is still
            English. See the content-layer note in the project brief. */}
        <p className="mt-2 max-w-2xl text-sm text-muted">{cards.provenance}</p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Las {cards.guides.length} publicaciones que acreditamos en estas
          páginas: {cards.guides.map((guide) => guide.label).join(", ")}.
        </p>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Los dieciocho sets también se siguen como parte del 100%, donde
          cuentan como sets terminados y no como cartas sueltas:{" "}
          <Link
            href={`${PENDING_PATHS.collectibles}/collectible-card-sets`}
            className="text-accent hover:underline"
          >
            mira el desglose set a set
          </Link>
          .
        </p>
      </section>

      {/* Faq renders its own FAQPage markup from this same array, so there is
          no second copy of it below. */}
      <Faq path={PATH} entries={faq} heading="Preguntas frecuentes sobre las cartas" />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      {/*
        One script, one graph: the page, its breadcrumb, and the list of sets
        it exists to index.

        The list entries now carry `item` URLs. They used to be bare names, so
        a crawler reading this learned that eighteen strings existed and
        nothing about where any of them led — while the page's own markup had
        linked to all eighteen the whole time. Naming the URL here states that
        the string and the page are the same thing, which is both better
        structured data and a second path to every set page for anything that
        reads JSON-LD but not anchors.
      */}
      <JsonLd
        data={pageGraphJsonLd([{ name: ui.nav.links.cards, path: PATH }], {
          dateModified: manifest.updatedAt,
          mainEntity: [
            itemListNode(
              listId(PATH),
              title(totals.cards),
              cards.sets.map((set) => ({
                name: set.name,
                url: cardSetPath(set.slug),
              })),
            ),
          ],
        })}
      />
    </Container>
  );
}

function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="rounded-card border border-line bg-surface p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 figure text-xl font-medium text-ink">
        {value}
      </dd>
      {note ? <dd className="mt-0.5 text-[11px] text-muted">{note}</dd> : null}
    </div>
  );
}

function ShortcutCard({
  href,
  title: cardTitle,
  blurb,
}: {
  href: string;
  title: string;
  blurb: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="block h-full rounded-card border border-line bg-surface p-4 transition-colors hover:border-accent"
      >
        <span className="font-medium text-ink">{cardTitle}</span>
        <span className="mt-1 block text-xs text-muted">{blurb}</span>
      </Link>
    </li>
  );
}
