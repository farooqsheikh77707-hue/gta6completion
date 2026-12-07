import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { JsonLd } from "@/components/JsonLd";
import {
  ContactLine,
  LegalFooterNav,
  LegalHeader,
  LegalSection,
} from "@/components/Legal";
import { PATHS, PENDING_PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import {
  ADS_ENABLED,
  LEGAL_ENTITY,
  LEGAL_JURISDICTION,
  siteConfig,
} from "@/lib/site-config";
import { ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

const TITLE = "Términos de uso";
const DESCRIPTION =
  "Las normas para usar este rastreador de GTA 6: qué puedes copiar, qué promete el sitio sobre sus datos y qué no promete.";
const PATH = PATHS.terms;

export const metadata: Metadata = buildPageMetadata({
  title: `${TITLE} – ${siteConfig.brand}`,
  description: DESCRIPTION,
  path: PATH,
  indexable: true,
});

/**
 * Terms of use.
 *
 * Short on purpose. There is no account to suspend, no payment to dispute and
 * no content for a visitor to upload, so most of a standard terms page would be
 * describing machinery this site does not have. What is left is the part that
 * actually matters to a reader: how reliable the data is, what they may do with
 * it, and whose trade marks they are looking at.
 *
 * LEGAL_JURISDICTION is unset by default and the page says so rather than
 * naming a country. Claiming the wrong governing law is worse than admitting
 * the detail is unsettled — a reader can work around honest incompleteness, but
 * a false clause misleads them about their own rights. That matters more in
 * Spanish, not less: the readership spans several countries with different
 * consumer law, which is exactly why the page does not pretend to know which
 * one applies.
 */
export default function TermsPage() {
  return (
    <Container>
      <LegalHeader
        title="Términos de uso"
        summary="Cortos y en palabras llanas. Usar el sitio significa que estás de acuerdo con lo que sigue."
      />

      <LegalSection heading="Qué es este sitio">
        <p>
          {siteConfig.brand} es una referencia y una lista de comprobación
          gratuitas y no oficiales para Grand Theft Auto VI. Es un proyecto de
          aficionados. {ui.footer.disclaimer}
        </p>
        <p>
          No hay cuenta que crear, nada que comprar y ninguna suscripción.
          Puedes usarlo, cerrarlo y no volver a pensar en él.
        </p>
      </LegalSection>

      <LegalSection heading="Qué fiabilidad tienen los datos">
        <p>
          Esto importa más que cualquier otra cláusula, así que no va enterrado
          al final.
        </p>
        <p>
          Nada de este sitio es oficial. Cada elemento se ha recopilado de guías
          publicadas, de los menús del juego y de lo que cuenta la comunidad, y
          cada uno lleva una etiqueta que dice hasta qué punto está respaldado:
          cuántas fuentes independientes coinciden, o si se contradicen. Cuando
          un dato no se conoce, el sitio dice que no se conoce en lugar de
          inventárselo.
        </p>
        <p>
          Así que los datos se ofrecen como nuestra mejor lectura de las pruebas
          que hay hoy, no como un hecho. Pueden estar mal, pueden quedarse
          desfasados tras una actualización, y una cifra que se apoya en una
          sola fuente puede cambiar perfectamente.{" "}
          <Link
            href={PENDING_PATHS.howItWorks}
            className="text-accent hover:underline"
          >
            Cómo funciona este rastreador
          </Link>{" "}
          explica las etiquetas a fondo, y el{" "}
          <Link
            href={PENDING_PATHS.changelog}
            className="text-accent hover:underline"
          >
            registro de cambios
          </Link>{" "}
          recoge cada modificación.
        </p>
        <p>
          Úsalo para planificar tu partida. No lo uses como palabra definitiva
          sobre nada que importe fuera de un videojuego.
        </p>
      </LegalSection>

      <LegalSection heading="Tu progreso es tuyo, y solo tú puedes conservarlo">
        <p>
          Tu lista la guarda tu propio navegador, no nosotros. Eso tiene una
          consecuencia que deberías saber antes de invertir cuarenta horas en
          ella:{" "}
          <strong>
            si borras los datos de tu navegador, cambias de dispositivo o usas
            una ventana privada, desaparece, y no tenemos ninguna copia con la
            que restaurarla.
          </strong>
        </p>
        <p>
          Exporta una copia de seguridad de vez en cuando. El rastreador te lo
          recordará. No podemos recuperar tu progreso, porque nunca lo tuvimos.
        </p>
      </LegalSection>

      <LegalSection heading="Qué puedes hacer con el contenido">
        <p>
          Los textos, las listas y la forma de organizar los datos que ves aquí
          son nuestros. Puedes, sin problema:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>usar cualquier cosa para tu propia partida, evidentemente;</li>
          <li>
            citar un fragmento corto o una cifra, siempre que acredites a{" "}
            {siteConfig.brand} y enlaces la página de la que lo tomaste;
          </li>
          <li>
            compartir un enlace, publicar un enlace de progreso o poner el
            overlay en un directo.
          </li>
        </ul>
        <p>Por favor, no:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            copies páginas enteras, tablas o la base de datos completa en otro
            sitio;
          </li>
          <li>
            hagas scraping a un ritmo que nos cueste dinero, ni lances
            peticiones masivas automatizadas;
          </li>
          <li>
            presentes nuestros datos como investigación propia, ni les quites
            las etiquetas de fuente: esas etiquetas son la parte honesta, y
            quitarlas convierte los datos en una mentira.
          </li>
        </ul>
        <p>
          Si quieres hacer algo que no está en ninguna de las dos listas,
          pregúntanos. Casi siempre la respuesta es sí.
        </p>
      </LegalSection>

      <LegalSection heading="Marcas registradas">
        <p>
          Grand Theft Auto, GTA, Rockstar Games y todos los nombres, logotipos y
          obras relacionados son propiedad de sus titulares. Aquí se usan solo
          para describir el juego del que trata este sitio, que es lo que el
          derecho de marcas llama uso nominativo. En este sitio no aparece
          ningún logotipo ni material gráfico oficial de Rockstar, y nada de lo
          que hay aquí está licenciado, aprobado ni respaldado por Rockstar
          Games o Take-Two Interactive.
        </p>
        <p>
          Si representas a un titular de derechos y quieres que cambiemos algo,
          dínoslo y se resolverá como corresponde, sin discusiones.
        </p>
      </LegalSection>

      <LegalSection heading="Los informes que nos envías">
        <p>
          Si nos envías una corrección con el formulario de una página, estás
          confirmando que puedes compartir lo que mandas y nos das permiso para
          usarlo para mejorar el sitio. Envía solo lo que hayas visto en el
          juego. No envíes material filtrado, extraído de los archivos del
          juego o no publicado: no se publicará.
        </p>
        <p>
          Los informes los lee una persona. Solo quien haya comprobado algo en
          el juego puede marcarlo como comprobado, así que un informe es el
          principio de un cambio aquí, no el cambio en sí.
        </p>
      </LegalSection>

      <LegalSection heading="Enlaces y otros sitios">
        <p>
          Cada fuente se <strong>cita por su nombre</strong> en la página que la
          usa, con la fecha en que se publicó y la fecha en que la comprobamos.
          Esos nombres no son enlaces. Igualmente puedes revisar nuestro trabajo
          —busca el nombre y la afirmación—, pero este sitio no te manda a otro.
        </p>
        <p>
          Los pocos enlaces externos que quedan están porque algo los exige: las
          fotografías y los datos del mapa se usan con una licencia Creative
          Commons que pide atribución, los vídeos incrustados pertenecen a quien
          los hizo, y las páginas de privacidad y de cookies enlazan a las
          políticas y a las opciones de baja de Google. No controlamos ninguno
          de esos sitios ni respondemos de lo que digan o hagan.
        </p>
        {ADS_ENABLED ? (
          <p>
            Los anuncios los elige y los sirve Google, no nosotros. No
            respaldamos lo que anuncian, y una queja sobre un anuncio es una
            queja para Google.
          </p>
        ) : null}
      </LegalSection>

      <LegalSection heading="Sin garantías, y límites de responsabilidad">
        <p>
          El sitio se ofrece tal cual, de forma gratuita y sin garantía de
          ningún tipo. No prometemos que esté disponible, que sea correcto, que
          esté completo ni que no tenga errores.
        </p>
        <p>
          En la medida en que la ley lo permita, no respondemos de ningún
          perjuicio derivado del uso del sitio, incluidos el progreso perdido,
          el tiempo dedicado a buscar un elemento que resultó estar mal, o
          cualquier cosa que haga un sitio enlazado. Nada de estos términos te
          quita un derecho que legalmente no se pueda quitar, y en algunos
          países eso incluye derechos que conservas diga lo que diga esta
          página.
        </p>
      </LegalSection>

      <LegalSection heading="Cambios, y dejar de usarlo">
        <p>
          Estos términos pueden cambiar; la fecha de arriba cambia con ellos. Se
          pueden añadir, modificar o retirar funciones, y el sitio podría dejar
          de publicarse del todo. Si algo de eso te preocupa, guarda una copia
          exportada: ese archivo es tuyo y sigue funcionando sin nosotros.
        </p>
        <p>
          Puedes dejar de usar el sitio cuando quieras. Eso es toda la salida.
        </p>
      </LegalSection>

      <LegalSection heading="Ley aplicable">
        {LEGAL_JURISDICTION === "" ? (
          <p>
            Aquí todavía no se indica la ley aplicable, porque nombrar la
            equivocada sería peor que no nombrar ninguna. Aparecerá en cuanto
            esté decidido. Hasta entonces, nada de esta sección limita los
            derechos que te dé la ley del lugar donde vives.
          </p>
        ) : (
          <p>
            Estos términos se rigen por la ley de {LEGAL_JURISDICTION}. Esto no
            te quita ningún derecho que tengas por la ley del país en el que
            vives.
          </p>
        )}
        {LEGAL_ENTITY === "" ? null : (
          <p>El sitio está gestionado por {LEGAL_ENTITY}.</p>
        )}
      </LegalSection>

      <LegalSection heading="Contacto">
        <ContactLine />
      </LegalSection>

      <LegalFooterNav current={PATH} />

      <JsonLd data={pageGraphJsonLd([{ name: TITLE, path: PATH }])} />
    </Container>
  );
}
