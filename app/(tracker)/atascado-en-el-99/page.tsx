import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { StuckChecker } from "@/components/StuckChecker";
import {
  getManifest,
  getRequiredMissionIds,
  getRequirementGroups,
} from "@/lib/data";
import { requirementsPageIsIndexable } from "@/lib/indexable";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const TITLE = "¿Atascado en el 99% en GTA 6? Descubre qué te falta";
const DESCRIPTION =
  "Introduce tus cifras de los menús del juego y mira exactamente qué requisitos del 100% aún no cumples, y por cuánto.";
const PATH = "/atascado-en-el-99";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // Indexable on the same basis as the requirements it checks against: the
  // tool is only useful if those are well evidenced.
  indexable: requirementsPageIsIndexable(getRequirementGroups()).indexable,
});

export default function StuckAt99Page() {
  const manifest = getManifest();
  const groups = getRequirementGroups();

  return (
    <Container>
      <h1 className="pt-6 text-page-title">
        ¿Atascado en el 99%?
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Los GTA anteriores tenían herramientas que leían el archivo de guardado
        y te decían qué faltaba. GTA 6 es solo para consola, así que no hay nada
        que subir; pero puedes leer tus cifras en los menús del juego, y esto te
        dirá qué requisitos se quedan cortos y por cuánto.
      </p>

      <StuckChecker
        groups={groups}
        requiredMissionIds={getRequiredMissionIds()}
      />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Por qué el juego no te lo dice
        </h2>
        <p className="mt-2 text-muted">
          El juego mantiene oculta su lista del 100% hasta que terminas la
          historia, así que mientras juegas no tienes ninguna lista con la que
          comparar. Las guías también informan de que la cifra de tu partida
          baja cuando termina la historia. Así es como acabas en el 99% sin nada
          evidente por hacer.
        </p>
        <p className="mt-2 text-muted">
          Ambas cosas son lo que se ha reportado, no algo que hayamos
          confirmado nosotros: no hemos visto esa pantalla con nuestros propios
          ojos. Son la razón de que exista esta página, así que las presentamos
          como lo que son.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Si aquí lo cumples todo y aún te falta algo
        </h2>
        <p className="mt-2 text-muted">
          Entonces lo que falta está en algo que no figura en nuestra lista.
          Los requisitos de aquí salen de listas publicadas que coinciden entre
          sí, y que coincidan no es una prueba: una de ellas podría estar mal,
          o la lista podría estar incompleta.
        </p>
        <p className="mt-2 text-muted">
          Si encuentras la pieza que falta, el formulario de informe de
          cualquier página de requisito nos la envía.
        </p>
      </section>

      <p className="mt-8 text-sm">
        <Link
          href="/gta-6-100-por-ciento"
          className="font-medium hover:text-accent"
        >
          Sigue los 35 requisitos a medida que avanzas →
        </Link>
      </p>

      {/* Questions drawn from what this page already explains, in the
          wording people search. The component emits the matching FAQPage
          markup from the same array. */}
      <Faq path={PATH}
        entries={[
          {
            q: "¿Por qué estoy atascado en el 99% en GTA 6?",
            a: "Casi siempre es porque a un requisito le falta poco, no porque algo esté roto. El juego oculta su propia lista del 100% hasta que terminas la historia, así que mientras juegas no tienes ninguna lista con la que comparar, y las guías informan de que la cifra de tu partida baja cuando termina la historia. Así es como acabas en el 99 sin nada evidente por hacer.",
          },
          {
            q: "¿Dónde veo lo que me falta?",
            a: "En el juego, la lista está en Progreso, luego Estadísticas y luego Completado al 100%, y solo después de la historia. Antes de eso, repasa uno a uno los 35 requisitos de aquí y comprueba cada cifra en el menú donde aparece.",
          },
          {
            q: "¿El juego me dice qué requisito me falta?",
            a: "Muestra cada requisito con su cifra, así que una línea que diga 97 de 100 es tu respuesta. Lo que no hace es señalarte los elementos que faltan, y por eso las páginas de cada requisito de aquí indican dónde leer cada cifra.",
          },
          {
            q: "¿Puedo quedarme sin el 100% para siempre?",
            a: "Las guías coinciden en que los requisitos en sí se pueden terminar en modo libre después de la historia. Algunas otras cosas del juego sí se pueden perder para siempre, así que mira la página de lo que puedes perder si vas por el principio.",
          },
          {
            q: "¿El 100% es lo mismo que el trofeo de platino?",
            a: "No. La lista del 100% del juego, nuestro propio catálogo y los 55 trofeos son tres puntuaciones distintas, y no cuadran entre sí. Completar el 100% te da un trofeo; no te da los demás.",
          },
        ]}
        heading="Preguntas habituales cuando te atascas"
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "¿Atascado en el 99%?", path: PATH }])} />
    </Container>
  );
}
