import type { Metadata } from "next";
import Link from "next/link";

import { ConsentChoicePanel } from "@/components/ConsentBanner";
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
import { ui } from "@/lib/ui";
import {
  ADS_ENABLED,
  ANALYTICS_ENABLED,
  GTM_ENABLED,
  siteConfig,
} from "@/lib/site-config";
import { pageGraphJsonLd } from "@/lib/structured-data";

const TITLE = "Política de cookies";
const DESCRIPTION =
  "Todas las cookies y claves de almacenamiento que este rastreador de GTA 6 puede usar, para qué sirve cada una y cómo borrarlas o rechazarlas.";
const PATH = PATHS.cookies;

export const metadata: Metadata = buildPageMetadata({
  title: `${TITLE} – ${siteConfig.brand}`,
  description: DESCRIPTION,
  path: PATH,
  indexable: true,
});

/**
 * The cookie policy.
 *
 * Deliberately a list of real keys rather than a list of categories. Every
 * name below is one this codebase actually writes, which means the page can be
 * checked against the source — and when a key is added or renamed, the honest
 * thing is to change this page in the same commit.
 *
 * The key names stay in English because they are identifiers, not prose: a
 * reader comparing this table against their browser's storage inspector has to
 * see the same string in both places. Everything describing them is Spanish.
 *
 * The distinction the page keeps making — cookie versus local storage — is not
 * pedantry. Cookies travel with every request; these keys never leave the
 * device. A reader deciding whether to trust the tracker deserves to know
 * which kind they are being asked about.
 */

type Row = {
  name: string;
  kind: string;
  purpose: string;
  life: string;
};

/** What the tracker itself writes. None of it is a cookie. */
const OWN_STORAGE: readonly Row[] = [
  {
    name: "gta6-progress",
    kind: "IndexedDB (base de datos gta6-tracker), con el almacenamiento local como respaldo",
    purpose:
      "Los elementos que has marcado, los contadores, tus partidas y tus ajustes, incluida la protección contra spoilers. Esto es el rastreador.",
    life: "Hasta que lo borres",
  },
  {
    name: "gta6-progress-backup",
    kind: "Almacenamiento local",
    purpose:
      "Una copia rotativa de lo anterior, para poder deshacer un guardado fallido o una importación que haya salido mal.",
    life: "Hasta que lo borres",
  },
  {
    name: "gta6-progress-replaced",
    kind: "Almacenamiento local",
    purpose:
      "El progreso que sustituyó una importación, guardado para poder revertirla.",
    life: "Hasta que lo borres",
  },
  {
    name: "gta6-cards",
    kind: "Almacenamiento local",
    purpose: "Qué cartas coleccionables has marcado.",
    life: "Hasta que lo borres",
  },
  {
    name: "gta6-vehicles",
    kind: "Almacenamiento local",
    purpose: "Qué vehículos has marcado.",
    life: "Hasta que lo borres",
  },
  {
    name: "gta6-theme",
    kind: "Almacenamiento local",
    purpose:
      "Tema claro u oscuro. Se lee antes de dibujar la página, para que el sitio no te muestre un color y luego otro.",
    life: "Hasta que lo borres",
  },
  {
    name: "gta6-backup-reminder",
    kind: "Almacenamiento local",
    purpose: "Cuándo se te recordó por última vez que exportaras una copia.",
    life: "Hasta que lo borres",
  },
  {
    name: "gta6-storage-probe",
    kind: "Almacenamiento local",
    purpose:
      "Una escritura de prueba, para comprobar si guardar funciona en tu navegador antes de que el rastreador te prometa que sí. Se elimina al instante.",
    life: "Se borra en el momento en que se lee",
  },
  {
    name: "gta6-consent",
    kind: "Almacenamiento local",
    purpose:
      "Tu respuesta al aviso de cookies y la fecha en que la diste. Se guarda aquí, y no en una cookie, para que tu decisión sobre las cookies no sea ella misma una cookie.",
    life: "Hasta que la cambies o la borres",
  },
];

/**
 * What Google's measurement can set, once a reader allows it.
 *
 * Phrased as "if the container loads Analytics" rather than stated flat, and
 * that hedge is not evasiveness. What a Tag Manager container loads is
 * configured in Google's own interface, outside this repository: this site
 * includes a container id and cannot see inside it. Naming `_ga` as a certainty
 * would be this page asserting something it has no way to check, on the one
 * page whose entire job is to be checkable. The same reasoning already governs
 * the advertising section below.
 */
const GOOGLE_COOKIES: readonly Row[] = [
  {
    name: "_ga",
    kind: "Cookie de Google",
    purpose:
      "Distinguir un navegador de otro para contar visitantes. Es la cookie principal de Google Analytics.",
    life: "Hasta 2 años",
  },
  {
    name: "_ga_… (acaba en un código)",
    kind: "Cookie de Google",
    purpose:
      "Mantener el estado de la sesión para esa misma medición. El código del final identifica la propiedad, no a ti.",
    life: "Hasta 2 años",
  },
];

export default function CookiesPage() {
  return (
    <Container>
      <LegalHeader
        title="Política de cookies"
        summary="La lista completa de lo que este sitio guarda en tu navegador, nombre por nombre, y cómo deshacerte de cualquiera de esas cosas."
      />

      <LegalSection heading="Lo esencial">
        <p>
          El rastreador no usa <strong>ninguna cookie</strong>. Guarda tu
          progreso con el almacenamiento local y con IndexedDB, que se quedan
          en tu dispositivo y nunca se envían con una petición web.
        </p>
        <p>
          {GTM_ENABLED
            ? "Las únicas cookies que pueden aparecer en este sitio son de Google, y ninguna se pone hasta que tú lo aceptes en el aviso."
            : "Ahora mismo no se carga nada que pueda poner una cookie."}{" "}
          {ADS_ENABLED
            ? "Google también sirve la publicidad, y para eso pone cookies."
            : "Cuando haya publicidad será de Google, y se te volverá a preguntar antes."}{" "}
          {ANALYTICS_ENABLED
            ? "Además hay un contador que no usa cookies y no necesita tu permiso."
            : ""}
        </p>
        <p>
          Rechazar no te cuesta nada: todo el sitio funciona igual sin una sola
          cookie.
        </p>

        {GTM_ENABLED ? (
          <div className="mt-4">
            <ConsentChoicePanel />
          </div>
        ) : null}
      </LegalSection>

      <LegalSection heading="Cookies y almacenamiento del navegador no son lo mismo">
        <p>Son dos cosas distintas, y la diferencia importa.</p>
        <p>
          Una <strong>cookie</strong> se adjunta a cada petición que tu
          navegador hace a un sitio, así que el servidor la ve. Eso es
          justamente lo que hace que las cookies sirvan para seguir a la gente.
        </p>
        <p>
          El <strong>almacenamiento local</strong> e <strong>IndexedDB</strong>{" "}
          son como un cajón privado dentro de tu navegador. El código que se
          ejecuta en la página puede leerlos, pero no se adjuntan a ninguna
          petición y ningún servidor los recibe a menos que una página los
          envíe a propósito. Este rastreador no los envía.
        </p>
      </LegalSection>

      <LegalSection heading="Lo que este sitio guarda por su cuenta">
        <p className="text-xs text-muted/70">
          Los nombres van en inglés porque son identificadores: son la misma
          cadena que verás si abres el almacenamiento de tu navegador.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line text-ink">
                <th className="py-2 pr-3 font-semibold">Nombre</th>
                <th className="py-2 pr-3 font-semibold">Tipo</th>
                <th className="py-2 pr-3 font-semibold">Para qué sirve</th>
                <th className="py-2 font-semibold">Cuánto dura</th>
              </tr>
            </thead>
            <tbody>
              {OWN_STORAGE.map((row) => (
                <tr key={row.name} className="border-b border-line/60">
                  <td className="py-2 pr-3 align-top font-mono text-[11px] text-ink">
                    {row.name}
                  </td>
                  <td className="py-2 pr-3 align-top">{row.kind}</td>
                  <td className="py-2 pr-3 align-top">{row.purpose}</td>
                  <td className="py-2 align-top">{row.life}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3">
          Cada una de estas cosas hace falta para que el rastreador funcione.
          Ninguna se usa para mostrarte publicidad ni para reconocerte en otro
          sitio.
        </p>
      </LegalSection>

      <LegalSection heading="Cookies de medición">
        {GTM_ENABLED ? (
          <>
            <p>
              Para contar las visitas usamos{" "}
              <strong>Google Tag Manager</strong>. Conviene que sepas tres cosas
              sobre cómo funciona, porque es menos sencillo que poner una cookie
              y ya está.
            </p>
            <p>
              <strong>Uno.</strong> El programa se descarga de un servidor de
              Google en cuanto abres la página, antes de que tú elijas nada. Eso
              significa que Google ve la petición, y con ella tu dirección IP y
              qué página estabas viendo. No podemos evitarlo sin dejar de medir
              por completo, así que lo decimos en vez de callarlo.
            </p>
            <p>
              <strong>Dos.</strong> Lo que ese programa <em>no</em> puede hacer
              hasta que tú lo aceptes es guardar nada en tu navegador ni
              asociarte con tus visitas anteriores. El sitio le da la orden de
              «denegado» antes de que llegue a ejecutarse, y esa orden solo
              cambia cuando pulsas «{ui.consent.accept}». Mientras esté en
              «denegado», lo
              que Google recibe es un número suelto, sin nada que lo una a ti.
            </p>
            <p>
              <strong>Tres.</strong> Qué herramientas carga ese gestor se
              configura dentro de Google, no en el código de este sitio, así que
              esta página no puede prometerte una lista cerrada. Si carga Google
              Analytics —que es para lo que está puesto— estas son sus cookies:
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-ink">
                    <th className="py-2 pr-3 font-semibold">Nombre</th>
                    <th className="py-2 pr-3 font-semibold">Tipo</th>
                    <th className="py-2 pr-3 font-semibold">Para qué sirve</th>
                    <th className="py-2 font-semibold">Cuánto dura</th>
                  </tr>
                </thead>
                <tbody>
                  {GOOGLE_COOKIES.map((row) => (
                    <tr key={row.name} className="border-b border-line/60">
                      <td className="py-2 pr-3 align-top font-mono text-[11px] text-ink">
                        {row.name}
                      </td>
                      <td className="py-2 pr-3 align-top">{row.kind}</td>
                      <td className="py-2 pr-3 align-top">{row.purpose}</td>
                      <td className="py-2 align-top">{row.life}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3">
              Lo que medimos son hechos sobre el uso del sitio: qué páginas se
              abren, cuántos elementos se marcan, si una exportación salió bien.
              Nunca se envía lo que escribes en el buscador, ni los nombres que
              le pones a tus partidas, ni nada que te identifique.
            </p>
            <p>
              La política de privacidad de Google está aquí:{" "}
              <Out href="https://policies.google.com/privacy">
                policies.google.com/privacy
              </Out>
              .
            </p>
          </>
        ) : (
          <p>
            Ahora mismo este sitio no carga ninguna herramienta de medición que
            pueda poner cookies. Si se añade alguna, aparecerá aquí con su
            nombre y su duración antes de ponerse en marcha, y se te preguntará
            primero.
          </p>
        )}
      </LegalSection>

      <LegalSection heading="Cookies de publicidad">
        <p>
          {ADS_ENABLED
            ? "Los anuncios de aquí los sirve Google AdSense, y Google pone cookies para hacerlo."
            : "Cuando se active la publicidad será con Google AdSense, y Google pondrá cookies para servir los anuncios. Hoy no se pone nada de eso."}{" "}
          Esas cookies son de Google, no nuestras: no podemos leerlas ni
          enumerarlas, porque Google puede cambiarlas en cualquier momento.
        </p>
        <p>Para qué se usan:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>elegir qué anuncio mostrarte;</li>
          <li>
            elegir anuncios según tus visitas anteriores a este sitio o a otros,
            que es lo que significa &laquo;personalizado&raquo;;
          </li>
          <li>limitar cuántas veces ves el mismo anuncio;</li>
          <li>detectar clics no válidos y fraude.</li>
        </ul>
        <p>
          Puedes desactivar la personalización sin que el sitio funcione peor:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <Out href="https://www.google.com/settings/ads">
              Configuración de anuncios de Google
            </Out>{" "}
            — desactiva los anuncios personalizados en todos los servicios de
            Google.
          </li>
          <li>
            <Out href="https://www.aboutads.info/choices/">
              aboutads.info/choices
            </Out>{" "}
            — para darte de baja de muchas redes de publicidad a la vez.
          </li>
          <li>
            <Out href="https://www.youronlinechoices.eu/">
              youronlinechoices.eu
            </Out>{" "}
            — lo mismo, para Europa.
          </li>
          <li>
            <Out href="https://policies.google.com/technologies/partner-sites">
              Cómo usa Google la información de los sitios que utilizan sus
              servicios
            </Out>{" "}
            — la explicación de Google.
          </li>
        </ul>
      </LegalSection>

      <LegalSection heading="Consentimiento">
        <p>
          El aviso se le muestra a todo el mundo, estés donde estés. Podríamos
          preguntar solo en Europa y medir sin pedir permiso en el resto del
          mundo, porque la ley de muchos países lo permite. No se hace: eso
          obligaría a esta página a explicarte que tus derechos aquí dependen de
          dónde estés sentado. Es más corto, y más honesto, tratar a todos
          igual.
        </p>
        <p>
          Hasta que elijas, todo está en «denegado»: ninguna cookie de medición
          ni de publicidad. Si rechazas, se queda así para siempre. Y puedes
          cambiar de opinión cuando quieras, desde el recuadro que hay al
          principio de esta página.
        </p>
        <p>
          Rechazarlas no te cuesta nada aquí. Todo —la lista, el mapa, los
          enlaces para compartir, las exportaciones— funciona sin una sola
          cookie, porque tu progreso lo guarda tu propio navegador.
        </p>
        <p>
          Hay una cosa que ese botón no puede hacer: borrar una cookie que
          Google ya hubiera puesto mientras la tenías aceptada. Eso solo lo
          puede hacer tu navegador, y justo debajo te explicamos cómo.
        </p>
      </LegalSection>

      <LegalSection heading="Cómo borrarlo o bloquearlo todo">
        <p>
          <strong>Borrar lo que ha guardado este sitio.</strong> Usa la opción
          de tu navegador para eliminar los datos del sitio, o las cookies y
          datos de sitios, en el caso de esta página. Eso borra todo lo de la
          tabla de arriba.
        </p>
        <p>
          Un aviso que conviene leer dos veces: eso borra también tu progreso,
          y no hay ninguna copia en ningún otro sitio.{" "}
          <Link href={PATHS.home} className="text-accent hover:underline">
            Exporta una copia de seguridad
          </Link>{" "}
          antes si quieres conservarlo.
        </p>
        <p>
          <strong>Bloquear las cookies.</strong> Todos los navegadores pueden
          bloquear las cookies de terceros, y casi todos ya lo hacen por
          defecto. Bloquearlas no rompe nada de este sitio.
        </p>
        <p>
          Las ventanas privadas o de incógnito tiran todo esto cuando las
          cierras, tu progreso incluido.
        </p>
      </LegalSection>

      <LegalSection heading="Cambios">
        <p>
          Si se añade, se renombra o se elimina una clave de almacenamiento,
          esta tabla cambia con ella y la fecha de arriba se mueve. La lista
          está pensada para que puedas comprobarla contra el sitio, no para ser
          un resumen de él.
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
