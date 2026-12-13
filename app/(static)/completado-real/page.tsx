import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import {
  getAllGroups,
  getManifest,
  getRequirementGroups,
  getTrophies,
} from "@/lib/data";
import { formatCount } from "@/lib/locale";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";
import { RequirementMarginChart } from "@/components/RequirementMarginChart";

const TITLE = "100% oficial vs. completado real en GTA 6";
const DESCRIPTION =
  "El 100% oficial en GTA 6 no es lo mismo que terminarlo todo, y la ponderación que hay detrás nunca se ha demostrado. Esto es lo que significa cada cifra.";
const PATH = "/completado-real";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // Original explanatory writing. It does not depend on item counts.
  indexable: true,
});

export default function TrueCompletionPage() {
  const manifest = getManifest();

  const requirements = getRequirementGroups()
    .flatMap((group) => group.requirements)
    .filter((entry) => entry.status === "active");

  const trophies = getTrophies().filter((entry) => entry.status === "active");

  const groups = getAllGroups();
  const trackable = groups
    .flatMap((group) => group.items)
    .filter((item) => item.status === "active").length;

  return (
    <Container>
      <h1 className="pt-6 text-page-title">
        Dos cifras distintas
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Los completistas sostienen que el 100% oficial en GTA 6 no es terminar
        el juego de verdad. No les falta razón, y las dos cifras miden cosas
        realmente distintas.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-base font-semibold">100% oficial</h2>
          <p className="mt-1 figure text-3xl font-bold">
            {requirements.length}
            <span className="ml-1 text-sm font-normal text-muted">
              requisitos
            </span>
          </p>
          <p className="mt-2 text-sm text-muted">
            La lista del propio juego. Cumplirla entera es lo que el juego
            llama 100%, y te da el trofeo de oro. No exige encontrarlo todo.
          </p>
          <Link
            href="/gta-6-100-por-ciento"
            className="mt-2 inline-block text-sm font-medium hover:text-accent"
          >
            Ir al seguimiento →
          </Link>
        </section>

        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-base font-semibold">Todo lo demás</h2>
          <p className="mt-1 figure text-3xl font-bold">
            {formatCount(trackable)}
            <span className="ml-1 text-sm font-normal text-muted">
              entradas por ahora
            </span>
          </p>
          <p className="mt-2 text-sm text-muted">
            Nuestro catálogo de lo que hay en el juego, incluido mucho que el
            100% oficial nunca pide. Es un inventario que todavía se está
            construyendo, no un total cerrado; por eso no hay porcentaje,
            porque no conocemos el denominador.
          </p>
          <Link
            href="/catalogo"
            className="mt-2 inline-block text-sm font-medium hover:text-accent"
          >
            Explorarlo →
          </Link>
        </section>
      </div>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Por qué el 100% oficial deja cosas fuera
        </h2>
        <p className="mt-2 text-muted">
          La mayoría de los requisitos piden una parte y no el total. Necesitas
          escanear 200 de los 277 modelos base de vehículos, estudiar 100 de 255
          animales, completar 15 de 18 sets de cartas y 300 de 397 saltos
          acrobáticos. En total, un jugador puede llegar al 100% oficial
          dejando cientos de cosas sueltas sin hacer, y saltarse las más
          incómodas es una estrategia deliberada, no un error.
        </p>
        <p className="mt-2 text-muted">
          Por eso cada página de requisito de esta web muestra el margen. Saber
          que puedes saltarte 77 vehículos es más útil que saber que hay 277.
        </p>

        {/*
         * The paragraph above is the most surprising true thing on the site and
         * it reads as an aside, because its evidence is eighteen separate
         * "200 of 277" figures spread across eighteen pages. Summed on one
         * axis it becomes the point of the page.
         *
         * Figures come from the requirements themselves, so the chart cannot
         * disagree with the pages it is summarising.
         */}
        <RequirementMarginChart
          requirements={requirements
            .filter(
              (entry): entry is typeof entry & { required: number; totalAvailable: number } =>
                typeof entry.required === "number" &&
                typeof entry.totalAvailable === "number",
            )
            .map((entry) => ({
              id: entry.id,
              name: entry.name,
              required: entry.required,
              totalAvailable: entry.totalAvailable,
            }))}
          noMarginCount={
            requirements.filter(
              (entry) =>
                typeof entry.required === "number" &&
                typeof entry.totalAvailable === "number" &&
                entry.required === entry.totalAvailable,
            ).length
          }
        />
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Y por qué no hay un único porcentaje
        </h2>
        <p className="mt-2 text-muted">
          El juego pondera sus requisitos internamente. Terminar la historia
          vale mucho más que encontrar un coleccionable, así que un simple
          &laquo;20 de 35 cumplidos&raquo; no equivale a
          &laquo;57% completado&raquo;.
        </p>
        <p className="mt-2 text-muted">
          Esas ponderaciones nunca se han establecido. Dos de los competidores
          más grandes publican modelos distintos, y comprobamos ambos el 21 de
          noviembre de 2026:
        </p>
        <ul className="mt-2 space-y-1.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-muted">
          <li>
            <strong className="text-ink">Un reparto en cuatro categorías</strong>{" "}
            (Historia 50%, Tareas 27%, Exploración y actividades 20%,
            Descubrimiento 3%) lo publica un sitio, con subponderaciones, y
            afirma que su propia lista usa esas cifras. No muestra ninguna
            prueba de juego que las respalde.
          </li>
          <li>
            <strong className="text-ink">Un modelo de tres grupos</strong> se
            deduce de otro, que habla de &laquo;tres grupos ponderados&raquo;
            pero no publica ningún porcentaje. Se le ha atribuido un reparto
            45/45/10; no encontramos esas cifras en su web actual.
          </li>
        </ul>
        <p className="mt-2 text-muted">
          Así que probablemente ni siquiera discrepan sobre lo mismo: uno
          divide el completado en cuatro partes y el otro en tres. Hasta que
          alguien lea las ponderaciones reales en la pantalla de completado del
          juego, cualquier porcentaje combinado es una suposición disfrazada de
          medición.
        </p>
        <p className="mt-2 text-muted">
          Nosotros publicamos el desacuerdo, y dejamos vacía nuestra propia
          ponderación. Una captura de esa pantalla zanjaría la cuestión; si
          encuentras una, el formulario de informe de cualquier página de
          requisito la acepta.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Una tercera cifra: los trofeos</h2>
        <p className="mt-2 text-muted">
          Hay {trophies.length} trofeos, y son otro sistema aparte. Uno de ellos
          se consigue con el 100% oficial, pero el resto pide cosas que la
          lista nunca menciona. Un trofeo nunca cuenta para ninguna de las dos
          cifras de arriba.
        </p>
        <Link
          href="/trofeos"
          className="mt-1 inline-block font-medium hover:text-accent"
        >
          La lista completa de trofeos →
        </Link>
      </section>

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([{ name: "Dos cifras distintas", path: PATH }])}
      />
    </Container>
  );
}
