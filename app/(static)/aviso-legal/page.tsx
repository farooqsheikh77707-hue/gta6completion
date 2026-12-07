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
import { agreementBlurb, agreementLabel } from "@/lib/agreement";
import { PATHS, PENDING_PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import { ADS_ENABLED, siteConfig } from "@/lib/site-config";
import type { SourceAgreement } from "@/lib/types";
import { ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

/** Best supported first here, which is the opposite of the sort order used in
 *  a list of items to doubt. This is an explanation, not a worklist. */
const AGREEMENT_ORDER: readonly SourceAgreement[] = [
  "three-plus",
  "two",
  "one",
  "conflict",
];

const TITLE = "Aviso legal";
const DESCRIPTION =
  "Este rastreador de GTA 6 no es oficial ni está respaldado por Rockstar Games. Qué fiabilidad tienen sus datos, cómo se tratan los spoilers y de dónde salen sus cifras.";
const PATH = PATHS.disclaimer;

export const metadata: Metadata = buildPageMetadata({
  title: `${TITLE} – ${siteConfig.brand}`,
  description: DESCRIPTION,
  path: PATH,
  indexable: true,
});

/**
 * The disclaimer.
 *
 * Mostly about one thing: this site publishes claims it cannot prove, and it
 * says so on every item. Making that explicit on its own page is not legal
 * cover, it is the product — a tracker that pretends to certainty is less
 * useful than one that tells you which figures to doubt.
 *
 * It overlaps with /terminos by design. A reader who lands here from a footer
 * link should not have to read the terms to find out whether a number can be
 * trusted.
 *
 * The labels are read from lib/agreement.ts, so this page and the badge on
 * every item say the same thing in the same words. That was already the rule
 * in English and it matters more now: a paraphrase written here in Spanish
 * would quietly become a second vocabulary, and the first thing to drift would
 * be the distinction between guides agreeing and anybody checking.
 */
export default function DisclaimerPage() {
  return (
    <Container>
      <LegalHeader
        title="Aviso legal"
        summary="Qué es este sitio, qué no es y cuánto peso darle a cualquier cifra que leas aquí."
      />

      <LegalSection heading="No es oficial ni tiene relación con Rockstar">
        <p>
          {siteConfig.brand} es un proyecto hecho por aficionados.{" "}
          {ui.footer.disclaimer}
        </p>
        <p>
          Grand Theft Auto, GTA, Rockstar Games y Take-Two Interactive son
          marcas de sus titulares, y aquí se usan solo para decir de qué juego
          trata este sitio. No se usa ningún logotipo ni material gráfico
          oficial. Nada de lo que hay aquí está aprobado, revisado ni licenciado
          por nadie de Rockstar.
        </p>
      </LegalSection>

      <LegalSection heading="Rockstar no ha confirmado nada de esto">
        <p>
          No existe una lista oficial de lo que cuenta para completar GTA 6 al
          100%, así que todas las listas de este sitio están montadas a partir
          del trabajo publicado por otras personas y de comprobaciones en el
          juego.
        </p>
        <p>
          Por eso cada elemento lleva una etiqueta que dice hasta qué punto está
          respaldado. Las etiquetas significan exactamente lo que dicen:
        </p>
        {/* Read from lib/agreement.ts rather than retyped, so the wording on
            this page is the same wording as the badge on every item. A
            paraphrase here would quietly become a second vocabulary. */}
        <ul className="list-disc space-y-1.5 pl-5">
          {AGREEMENT_ORDER.map((agreement) => (
            <li key={agreement}>
              <strong>{agreementLabel(agreement)}</strong> —{" "}
              {agreementBlurb(agreement)}
            </li>
          ))}
        </ul>
        <p>
          Nunca usamos la palabra &laquo;verificado&raquo; para referirnos a un
          número de guías que coinciden, porque coincidir no es demostrar.
          Varias guías repitiéndose entre ellas son una sola afirmación, no
          tres.{" "}
          <Link
            href={PENDING_PATHS.howItWorks}
            className="text-accent hover:underline"
          >
            Cómo funciona este rastreador
          </Link>{" "}
          explica el método completo.
        </p>
      </LegalSection>

      <LegalSection heading="Cifras que no hemos calculado nosotros">
        <p>
          Cuando otro sitio publica una cifra —cuánto tarda algo, lo difícil que
          es—, decimos de qué sitio viene, en qué se basa y qué tiene de débil.
          No publicamos una cifra propia si no podemos mostrar cómo la hemos
          obtenido, y no repetimos una afirmación de una página que no hayamos
          leído.
        </p>
        <p>
          Aquí el hueco en blanco es una respuesta de verdad. Un campo vacío
          significa que todavía nadie tiene una fuente lo bastante buena, no que
          se nos haya olvidado.
        </p>
      </LegalSection>

      <LegalSection heading="Spoilers">
        <p>
          La protección contra spoilers está{" "}
          <strong>activada por defecto</strong>. Los nombres de las misiones, lo
          que pasa en la historia y los elementos del final del juego se quedan
          ocultos hasta que la desactivas tú.
        </p>
        <p>
          En cuanto la desactives, verás contenido de la historia. Para eso está
          el interruptor, y es lo único de este sitio que no se puede deshacer,
          así que púlsalo sabiendo lo que hace.
        </p>
      </LegalSection>

      <LegalSection heading="Sin filtraciones ni datos extraídos del juego">
        <p>
          Nada de este sitio viene de versiones filtradas, de archivos
          extraídos del juego ni de material sin publicar, y los informes que
          contengan algo de eso no se publican. Todo lo que hay aquí viene del
          juego ya publicado, de guías publicadas o de anuncios oficiales.
        </p>
      </LegalSection>

      <LegalSection heading="Las actualizaciones mueven la portería">
        <p>
          Rockstar actualiza sus juegos. Un requisito, un recuento o una
          ubicación que eran correctos en el lanzamiento pueden cambiar, y
          también puede cambiar si algo se puede perder para siempre. El{" "}
          <Link
            href={PENDING_PATHS.changelog}
            className="text-accent hover:underline"
          >
            registro de cambios
          </Link>{" "}
          recoge qué cambió y cuándo. Si el juego y este sitio no coinciden, el
          juego tiene razón; y te agradecemos que nos lo cuentes.
        </p>
      </LegalSection>

      <LegalSection heading="Fuentes, enlaces externos y publicidad">
        <p>
          Cada guía que hemos usado se cita por su nombre en la página que la
          usa, con la fecha en que se publicó y la fecha en que la
          comprobamos. Esos nombres no son enlaces. Igualmente puedes revisar
          cualquier afirmación —busca el nombre y la afirmación—, y citar la
          fuente es precisamente lo que hace que una etiqueta como
          &laquo;{agreementLabel("two")}&raquo; signifique algo.
        </p>
        <p>
          Los enlaces externos que siguen aquí están porque algo los exige: las
          fotografías y los datos del mapa que se usan con una licencia Creative
          Commons que pide atribución, los vídeos incrustados que pertenecen a
          quien los hizo, y los enlaces a políticas y a opciones de baja de las
          páginas de privacidad y de cookies. No controlamos esos sitios, no
          podemos responder por ellos y no somos responsables de su contenido
          ni de lo que hagan con tus datos.
        </p>
        <p>
          {ADS_ENABLED
            ? "Los anuncios de este sitio los elige y los sirve Google. No los elegimos nosotros, no los respaldamos y no ganamos nada con lo que afirmen."
            : "En este sitio todavía no hay publicidad. Cuando la haya, los anuncios los elegirá y los servirá Google, no nosotros: no los escogeremos ni los respaldaremos."}{" "}
          Nada de este sitio es contenido pagado, y ninguna fuente se cita
          porque alguien haya pagado por ello.
        </p>
      </LegalSection>

      <LegalSection heading="No es asesoramiento">
        <p>
          Esto es una guía de un videojuego. No es asesoramiento profesional de
          ningún tipo, y ninguna parte debería usarse para tomar una decisión
          fuera del juego.
        </p>
      </LegalSection>

      <LegalSection heading="¿Has visto algo mal?">
        <p>
          Entonces está mal, y preferimos saberlo. Casi todas las páginas tienen
          al final un formulario de correcciones que te prepara un informe
          ordenado. Las correcciones son la principal manera en que este sitio
          mejora.
        </p>
        <ContactLine />
      </LegalSection>

      <LegalFooterNav current={PATH} />

      <JsonLd data={pageGraphJsonLd([{ name: TITLE, path: PATH }])} />
    </Container>
  );
}
