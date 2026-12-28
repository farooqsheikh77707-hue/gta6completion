import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { JsonLd } from "@/components/JsonLd";
import {
  ContactLine,
  LegalFooterNav,
  LegalHeader,
  LegalSection,
  Out,
} from "@/components/Legal";
import { PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import {
  ADS_ENABLED,
  ANALYTICS_ENABLED,
  GTM_ENABLED,
  LEGAL_ENTITY,
  siteConfig,
  VERCEL_ANALYTICS_ENABLED,
} from "@/lib/site-config";
import { submissionDestination } from "@/lib/submission";
import { ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

const TITLE = "Política de privacidad";
const DESCRIPTION =
  "Qué guarda este rastreador de GTA 6 y qué no, cómo funcionan la publicidad y las cookies, y cómo desactivarlas. Tu lista se queda en tu navegador.";
const PATH = PATHS.privacy;

export const metadata: Metadata = buildPageMetadata({
  title: `${TITLE} – ${siteConfig.brand}`,
  description: DESCRIPTION,
  path: PATH,
  indexable: true,
});

/**
 * The privacy policy.
 *
 * Three rules shaped this page.
 *
 * First, it describes this site, not a generic site. The tracker keeps
 * progress in the browser, there is no account, no server-side profile and no
 * login. Saying "we may collect your name and address" when no form on the
 * site asks for either is the kind of boilerplate that makes a reader stop
 * believing the parts that matter.
 *
 * That first rule is why the measurement section was rewritten when Google Tag
 * Manager arrived. It used to say the only script the layout could inject was
 * cookieless, which was true of Plausible and became false the moment a tag
 * manager was added. The page now states the two things a reader actually
 * needs and that a vaguer wording would have hidden: that consent is denied
 * until they say otherwise, and that Google nonetheless sees the request which
 * fetches its own script, IP included. The second admission costs nothing to
 * make and is the kind of thing that makes the first one believable.
 *
 * Second, Google's AdSense policies require the advertising and cookie
 * disclosures to be published *before* ads run, so they are here now. The
 * tense follows ADS_ENABLED: what Google will do once ads are switched on, or
 * what it is doing today. A policy written in the present tense while no ad has
 * ever loaded is a false statement on a page whose only job is to be true.
 *
 * Third, now that it is in Spanish: this is a translation of meaning, not of
 * words. The disclosures Google requires are reproduced in full and the
 * opt-out links are unchanged, because those are the parts a reader has to be
 * able to act on. Neutral Spanish throughout, "tú" rather than "usted" — a
 * policy that addresses a reader formally while the rest of the site speaks to
 * them plainly reads as if it were written by somebody else, which is exactly
 * the impression this page should not give.
 */
export default function PrivacyPage() {
  // The page speaks as "nosotros" throughout and names the legal operator
  // once, in "Quién lleva este sitio". Splicing a company name into every
  // sentence either breaks the grammar or needs a singular/plural branch at
  // each use, and neither is worth it for a page that has to read easily.
  const submissions = submissionDestination();

  return (
    <Container>
      <LegalHeader
        title="Política de privacidad"
        summary="Qué guarda este sitio, qué no guarda y qué puedes decidir tú. Escrita para leerse, no para saltarse."
      />

      <LegalSection heading="Lo esencial">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Tu lista de progreso vive en tu navegador. Nunca se nos envía.
          </li>
          <li>No hay cuenta, ni contraseña, ni inicio de sesión.</li>
          <li>Nunca te pedimos tu nombre, tu correo ni tu edad.</li>
          <li>
            {ADS_ENABLED
              ? "La publicidad de este sitio la sirve Google, que usa cookies. Puedes desactivar los anuncios personalizados."
              : "Aquí todavía no hay publicidad. Cuando la haya vendrá de Google, que usa cookies, y podrás desactivar los anuncios personalizados."}
          </li>
          <li>
            {GTM_ENABLED
              ? "Las visitas se cuentan con una herramienta de Google que pone cookies. No puede guardar ninguna ni reconocerte hasta que tú lo aceptes, y rechazar no cambia nada de lo que ves."
              : ANALYTICS_ENABLED
                ? "Las visitas se cuentan con una herramienta sin cookies que no puede identificarte."
                : "Ahora mismo no se carga ninguna herramienta de analítica ni de medición."}
          </li>
        </ul>
        <p>
          El resto de la página explica cada punto a fondo. Si algo no te queda
          claro, pregúntanos: tienes la vía al final, en{" "}
          <strong>Contacto</strong>.
        </p>
      </LegalSection>

      <LegalSection heading="Quién lleva este sitio">
        {LEGAL_ENTITY === "" ? (
          <p>
            {siteConfig.brand} es un proyecto independiente de aficionados, no
            oficial, llevado por una sola persona. El nombre legal del
            responsable todavía no se ha publicado. Aparecerá aquí en cuanto
            esté decidido.
          </p>
        ) : (
          <p>
            {siteConfig.brand} es un proyecto independiente de aficionados, no
            oficial, gestionado por {LEGAL_ENTITY}.
          </p>
        )}
        <p>{ui.footer.disclaimer}</p>
      </LegalSection>

      <LegalSection heading="Tu progreso se queda en tu navegador">
        <p>
          Cuando marcas un elemento, el rastreador lo guarda en tu propio
          dispositivo con dos funciones estándar del navegador: IndexedDB y el
          almacenamiento local. Nada de tu progreso viaja a un servidor. No
          existe una copia que podamos leer, perder ni entregar a nadie.
        </p>
        <p>Lo que se guarda en tu dispositivo:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>qué elementos has marcado y el valor de tus contadores;</li>
          <li>
            los nombres que les pongas a tus partidas, si creas más de una;
          </li>
          <li>
            tus ajustes: la protección contra spoilers, si ocultas lo que ya
            has terminado y si prefieres el tema claro u oscuro;
          </li>
          <li>
            una copia de seguridad reciente, para poder deshacer una
            importación que haya salido mal.
          </li>
        </ul>
        <p>
          Si borras los datos de este sitio en tu navegador, todo eso
          desaparece. También puedes exportarlo a un archivo cuando quieras e
          importar ese archivo en otro dispositivo. La exportación es un
          archivo normal que controlas tú; no se sube a ningún sitio.
        </p>
      </LegalSection>

      <LegalSection heading="Enlaces para compartir">
        <p>
          Un enlace para compartir mete tu progreso dentro de la propia
          dirección web. El progreso está en el enlace, no en una base de datos
          nuestra. Cualquiera que tenga el enlace puede ver esa foto de tu
          lista, así que trátalo como tratarías una captura de pantalla de tu
          progreso: puedes publicarla sin problema, pero ya no hay manera de
          despublicarla.
        </p>
        <p>
          Un enlace para compartir lleva las marcas y los contadores. No lleva
          tus ajustes ni los nombres de tus partidas.
        </p>
      </LegalSection>

      <LegalSection heading="El formulario de correcciones">
        <p>
          Casi todas las páginas de la base de datos tienen un formulario para
          avisar de errores. Por sí solo no envía nada.{" "}
          {submissions === null
            ? "No hay ningún destino configurado, así que el formulario prepara el informe y te lo copia para que lo envíes por donde quieras. Al pulsar el botón no se nos manda nada."
            : "Abre un informe público ya rellenado que tú decides si enviar. Como ese informe es público, no pongas en él nada que no quieras ver publicado."}
        </p>
        <p>
          Lo que escribas en ese formulario lo decides tú. Por favor, no
          incluyas datos personales: no nos hacen falta para corregir una
          página.
        </p>
      </LegalSection>

      <LegalSection heading="Medición de visitas">
        {GTM_ENABLED ? (
          <>
            <p>
              Las visitas se cuentan con <strong>Google Tag Manager</strong>, el
              gestor con el que Google carga sus herramientas de medición. Pone
              cookies, y por eso aparece un aviso la primera vez que entras.
            </p>
            <p>
              Antes de que ese programa llegue a ejecutarse, el sitio le da a
              Google una instrucción: todo denegado. No puede guardar cookies,
              no puede unir esta visita con ninguna otra y no puede usar nada de
              esto para personalizar publicidad. Esa instrucción solo cambia si
              pulsas &laquo;{ui.consent.accept}&raquo;, y puedes volver atrás
              cuando quieras desde la{" "}
              <Link href={PATHS.cookies} className="text-accent hover:underline">
                política de cookies
              </Link>
              .
            </p>
            <p>
              Hay algo que ese &laquo;denegado&raquo; no evita, y preferimos
              decirlo claro en vez de dejarlo en la letra pequeña: para cargar
              el programa, tu navegador tiene que pedírselo a un servidor de
              Google, y en esa petición Google ve tu dirección IP y la página en
              la que estabas. Eso pasa con cualquier herramienta alojada por
              Google y no hay forma de usarla evitándolo. Lo que sí evita el
              &laquo;denegado&raquo; es que eso quede guardado o asociado
              contigo.
            </p>
            <p>
              Lo que se mide son hechos sobre el uso del sitio: qué páginas se
              abren, cuántos elementos se marcan, si una exportación salió bien.
              Lo que escribes en el buscador y los nombres que les pones a tus
              partidas nunca se envían.
            </p>
            <p>
              La política de privacidad de Google está aquí:{" "}
              <Out href="https://policies.google.com/privacy">
                policies.google.com/privacy
              </Out>
              .
            </p>
            {ANALYTICS_ENABLED ? (
              <p>
                Además se usa Plausible Analytics, que no pone cookies y por eso
                no necesita tu permiso:{" "}
                <Out href="https://plausible.io/privacy">
                  plausible.io/privacy
                </Out>
                .
              </p>
            ) : null}
          </>
        ) : ANALYTICS_ENABLED ? (
          <>
            <p>
              Las visitas se cuentan con Plausible Analytics, una herramienta
              sin cookies. No pone cookies, no guarda ningún identificador en
              tu dispositivo y no te sigue por otros sitios. No sirve para
              averiguar quién eres.
            </p>
            <p>
              Registra la página, el sitio desde el que llegas, tu país y, a
              grandes rasgos, el tipo de dispositivo. También registra unas
              pocas acciones simples, como &laquo;se ha marcado un
              elemento&raquo; o &laquo;se ha creado un enlace para
              compartir&raquo;, solo como números. Lo que escribes en el
              buscador y los nombres de tus partidas nunca se envían.
            </p>
            <p>
              La política de Plausible está aquí:{" "}
              <Out href="https://plausible.io/privacy">
                plausible.io/privacy
              </Out>
              .
            </p>
          </>
        ) : (
          <p>
            Ahora mismo este sitio no carga ninguna herramienta de analítica ni
            de medición. Si se añade alguna, será una herramienta sin cookies
            que no pueda identificarte, y esta sección se actualizará antes de
            que empiece a funcionar.
          </p>
        )}
        {VERCEL_ANALYTICS_ENABLED ? (
          <p>
            Además, las visitas se cuentan con Vercel Web Analytics, la
            medición de la empresa que aloja el sitio. No pone cookies, no
            guarda nada en tu dispositivo y no sirve para saber quién eres:
            registra la página, el sitio desde el que llegas, tu país y el tipo
            de dispositivo, solo como recuentos. Su política está aquí:{" "}
            <Out href="https://vercel.com/docs/analytics/privacy-policy">
              vercel.com/docs/analytics/privacy-policy
            </Out>
            .
          </p>
        ) : null}
      </LegalSection>

      <LegalSection heading="Publicidad y cookies">
        <p>
          {ADS_ENABLED
            ? "Este sitio muestra anuncios servidos por Google, mediante Google AdSense."
            : "Este sitio todavía no muestra anuncios. Cuando lo haga, los servirá Google mediante Google AdSense. Publicamos esta información por adelantado para que nada cambie el día que se activen."}
        </p>
        <p>La información que Google exige, en palabras llanas:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Proveedores externos, Google incluido, usan cookies para mostrar
            anuncios basados en tus visitas anteriores a este sitio o a otros.
          </li>
          <li>
            El uso de cookies de publicidad por parte de Google le permite, a
            él y a sus socios, mostrarte anuncios según tus visitas a este
            sitio y a otros lugares de internet.
          </li>
          <li>
            Puedes desactivar la publicidad personalizada en la{" "}
            <Out href="https://www.google.com/settings/ads">
              configuración de anuncios de Google
            </Out>
            .
          </li>
          <li>
            También puedes impedir que un proveedor externo use cookies para
            publicidad personalizada en{" "}
            <Out href="https://www.aboutads.info/choices/">
              aboutads.info/choices
            </Out>{" "}
            o, si estás en Europa, en{" "}
            <Out href="https://www.youronlinechoices.eu/">
              youronlinechoices.eu
            </Out>
            .
          </li>
          <li>
            Si no has desactivado las cookies de terceros, puede que sigas
            viendo anuncios. Simplemente serán menos relevantes para ti.
          </li>
        </ul>
        <p>
          Cómo trata Google los datos de los sitios que usan sus servicios se
          explica aquí:{" "}
          <Out href="https://policies.google.com/technologies/partner-sites">
            Cómo usa Google la información de sitios o aplicaciones que utilizan
            nuestros servicios
          </Out>
          . La política de privacidad de Google está en{" "}
          <Out href="https://policies.google.com/privacy">
            policies.google.com/privacy
          </Out>
          .
        </p>
        <p>
          La{" "}
          <Link href={PATHS.cookies} className="text-accent hover:underline">
            política de cookies
          </Link>{" "}
          enumera todas las cookies y claves de almacenamiento que este sitio
          puede llegar a usar.
        </p>
      </LegalSection>

      <LegalSection heading="Si estás en Europa o en el Reino Unido">
        <p>
          Donde la ley lo exige, se muestra un aviso de consentimiento antes de
          poner cualquier cookie de publicidad o de personalización, como pide
          la política de consentimiento de usuarios de la UE de Google. Puedes
          aceptar, rechazar o cambiar de opinión más tarde. Rechazar no rompe el
          rastreador: todo lo que hay en este sitio funciona sin cookies de
          publicidad, porque tu progreso lo guarda tu propio navegador.
        </p>
        <p>
          La base legal para los pocos datos que intervienen es el
          consentimiento, en lo relativo a publicidad y personalización, y el
          interés legítimo para mantener el sitio en marcha y seguro. Tienes
          derecho a preguntar qué se guarda sobre ti, a que se corrija o se
          borre, y a reclamar ante tu autoridad de protección de datos. En la
          práctica no tenemos ninguna cuenta, ningún perfil ni ningún dato de
          progreso tuyo, así que para casi todas las solicitudes la respuesta
          honesta es que no hay nada que entregar. Cuando sea un socio
          publicitario el que tenga datos, se aplican su política y sus
          controles, y los enlaces de arriba son la vía más rápida.
        </p>
      </LegalSection>

      <LegalSection heading="Si estás en California">
        <p>
          No vendemos ni compartimos información personal, y aquí no se recoge
          información personal que vender. Con la CCPA y la CPRA puedes
          preguntar qué se recoge, pedir que se borre y oponerte a su venta o a
          que se comparta. Como en California las cookies de publicidad pueden
          contar como &laquo;compartir&raquo;,{" "}
          {ADS_ENABLED
            ? "los enlaces de arriba son la forma de ejercer esa opción aquí."
            : "los enlaces de arriba serán la forma de ejercer esa opción cuando haya publicidad."}{" "}
          Nunca se te tratará de forma distinta por hacer cualquiera de estas
          peticiones.
        </p>
      </LegalSection>

      <LegalSection heading="Menores">
        <p>
          Este sitio no está dirigido a menores y nada de lo que hay aquí está
          pensado para atraerlos. El juego del que trata está clasificado M
          (para adultos) por la ESRB y 18 por PEGI, así que el público son
          personas adultas.
        </p>
        <p>
          No recogemos a sabiendas nada de un menor de 13 años. No hay registro
          ni ningún formulario que pida datos personales, así que hay muy poco
          que recoger. Si crees que un menor ha enviado datos personales a
          través del formulario de correcciones, escríbenos y se borrarán.
        </p>
      </LegalSection>

      <LegalSection heading="Alojamiento y registros del servidor">
        <p>
          El sitio está alojado en Vercel. Como cualquier alojamiento web, sus
          servidores registran datos técnicos de cada petición —dirección IP,
          hora, página solicitada, navegador y página de procedencia— para
          servir las páginas y frenar los abusos. Esos registros son de Vercel,
          se guardan poco tiempo y no se usan para construir ningún perfil
          tuyo. Política de Vercel:{" "}
          <Out href="https://vercel.com/legal/privacy-policy">
            vercel.com/legal/privacy-policy
          </Out>
          .
        </p>
        <p>
          Las tipografías de los títulos se sirven desde este sitio y no desde
          Google Fonts, igual que las imágenes del mapa.{" "}
          {ADS_ENABLED || ANALYTICS_ENABLED
            ? "Aparte de los scripts descritos arriba, cargar una página de aquí no llama a nadie más."
            : "Ahora mismo, cargar una página de aquí no llama absolutamente a nadie más."}
        </p>
      </LegalSection>

      <LegalSection heading="Cuánto tiempo se guarda cada cosa">
        <p>
          Tu progreso se queda en tu navegador hasta que lo borres, y puedes
          borrarlo cuando quieras desde el rastreador o eliminando los datos
          del sitio. Los registros del servidor los guarda el alojamiento
          durante poco tiempo. Cualquier informe de corrección que decidas
          enviar se conserva solo mientras se trabaja en el arreglo. Los socios
          de publicidad y analítica guardan los datos durante los plazos que
          fijan sus propias políticas, enlazadas arriba.
        </p>
      </LegalSection>

      <LegalSection heading="Enlaces a otros sitios">
        <p>
          Las fuentes se citan por su nombre en la página, sin enlace, así que
          leer este sitio no entrega tu visita a nadie. Los enlaces externos
          que quedan son los que algo nos obliga a poner: el crédito de las
          fotografías y de los datos del mapa que usamos con licencia Creative
          Commons, los vídeos incrustados y las páginas de políticas y de baja
          que aparecen arriba.
        </p>
        <p>
          Esos sitios tienen sus propias políticas de privacidad y sus propias
          cookies, y no respondemos ni de unas ni de otras. El vídeo incrustado
          es el caso que conviene conocer: no se carga hasta que pulsas para
          reproducirlo, y en ese momento el servicio de vídeo verá tu petición.
        </p>
      </LegalSection>

      <LegalSection heading="Cambios en esta política">
        <p>
          Cuando esta política cambie, cambiará con ella la fecha de arriba. Un
          cambio que afecte a qué se recoge o con quién se comparte se publicará
          aquí antes de entrar en vigor, no después.
        </p>
      </LegalSection>

      <LegalSection heading="Contacto">
        <ContactLine />
      </LegalSection>

      <LegalFooterNav current={PATH} />

      <JsonLd data={pageGraphJsonLd([{ name: TITLE, path: PATH }])} />
    </Container>
  );
}
