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
import { CONTACT_EMAIL, LEGAL_ENTITY, siteConfig } from "@/lib/site-config";
import { submissionDestination } from "@/lib/submission";
import { ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

const TITLE = "Contacto";
const DESCRIPTION =
  "Cómo avisar de un error en este rastreador de GTA 6, pedir permiso para reutilizar sus datos o plantear una cuestión de derechos o de privacidad.";
const PATH = PATHS.contact;

export const metadata: Metadata = buildPageMetadata({
  title: `${TITLE} – ${siteConfig.brand}`,
  description: DESCRIPTION,
  path: PATH,
  indexable: true,
});

/**
 * Contact.
 *
 * AdSense review wants a way to reach whoever runs the site, and so does
 * anybody with a correction. What it does not get is a form that posts
 * somewhere: app/api/submissions exists but is deliberately unimplemented, so a
 * form here would be a box that swallows what people type. The honest version
 * is a page that routes each kind of message to something that actually works.
 *
 * The email address comes from NEXT_PUBLIC_CONTACT_EMAIL. Until that is set
 * the page says there is none rather than printing an address that bounces.
 */
export default function ContactPage() {
  // A message can only arrive if there is somewhere for it to arrive. With
  // neither an address nor a submission destination configured, the report
  // form composes and copies but delivers nothing — so the page says that
  // plainly instead of promising that every message is read.
  const reachable = CONTACT_EMAIL !== "" || submissionDestination() !== null;

  return (
    <Container>
      <LegalHeader
        title="Contacto"
        summary="Correcciones, permisos de reutilización, cuestiones de derechos. Aquí tienes la vía más rápida para cada cosa."
      />

      <LegalSection heading="Avisar de un error: la vía rápida">
        <p>
          Ve a la página donde está el problema y abre el formulario de
          correcciones que hay al final. Elige de qué tipo de aviso se trata,
          cuenta qué has visto, y te prepara un informe ordenado que ya incluye
          la página, el elemento y la versión de los datos que estabas mirando.
        </p>
        <p>
          Ese contexto es justo lo que hace que esta vía sea mejor que un correo.
          Un aviso que dice &laquo;el número de saltos acrobáticos está
          mal&raquo; cuesta mucho de resolver; el mismo aviso con la página y la
          versión adjuntas se resuelve en un minuto.
        </p>
        <p>
          Ayuda enormemente que cuentes <em>cómo</em> lo sabes: qué hiciste en
          el juego, en qué plataforma y después de qué actualización.
        </p>
      </LegalSection>

      <LegalSection heading="Cualquier otra cosa">
        <ContactLine />
        {reachable ? null : (
          <p>
            Dicho claramente: sin una dirección publicada y sin ningún destino
            configurado, el formulario prepara tu informe pero no puede
            entregarlo. Abrir una vía de entrada real es la siguiente tarea de
            esta página. Hasta que exista, guarda lo que hayas escrito: seguirá
            mereciendo la pena enviarlo.
          </p>
        )}
      </LegalSection>

      <LegalSection heading="Qué puedes esperar">
        <p>
          Esto es el proyecto personal de una sola persona, no un servicio de
          soporte.{" "}
          {reachable
            ? "Todos los mensajes se leen. No todos reciben respuesta, y una corrección suele aparecer como una página cambiada y no como un correo de vuelta: mira el"
            : "Cuando haya una vía de entrada, todos los mensajes se leerán, y una corrección aparecerá normalmente como una página cambiada y no como una respuesta: mira el"}{" "}
          <Link
            href={PENDING_PATHS.changelog}
            className="text-accent hover:underline"
          >
            registro de cambios
          </Link>
          .
        </p>
        <p>
          Una corrección solo la marca como comprobada alguien que la ha visto
          en el juego. Así que un informe bien documentado puede estar un tiempo
          esperando antes de cambiar una etiqueta. Esa lentitud es intencionada.
        </p>
      </LegalSection>

      <LegalSection heading="Titulares de derechos">
        <p>
          Si representas a Rockstar Games, a Take-Two Interactive o a cualquier
          sitio cuyo trabajo se cite aquí, y quieres que se retire o se cambie
          algo, dilo y se resolverá con rapidez. Incluye la página exacta y cuál
          es el problema, por favor. No hay nada que discutir.
        </p>
        <p>
          {ui.footer.disclaimer} No se usa ningún logotipo ni material gráfico
          oficial, y no se copia texto de otras webs.
        </p>
      </LegalSection>

      <LegalSection heading="Privacidad y solicitudes de datos">
        <p>
          Conviene saberlo antes de escribir: tu progreso lo guarda tu propio
          navegador y nunca se nos envía, no hay cuentas y no tenemos ningún
          perfil tuyo. Para casi todas las solicitudes de datos, la respuesta
          honesta es que no hay nada archivado que entregar ni que borrar.
        </p>
        <p>
          Puedes borrarlo todo tú mismo eliminando los datos de este sitio en tu
          navegador. La{" "}
          <Link href={PATHS.privacy} className="text-accent hover:underline">
            política de privacidad
          </Link>{" "}
          lo explica en detalle, y la{" "}
          <Link href={PATHS.cookies} className="text-accent hover:underline">
            política de cookies
          </Link>{" "}
          enumera cada clave por su nombre.
        </p>
      </LegalSection>

      <LegalSection heading="Por favor, no envíes">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            material filtrado, extraído de los archivos del juego o sin
            publicar: no se publicará;
          </li>
          <li>
            datos personales tuyos ni de nadie; aquí no hacen falta para nada;
          </li>
          <li>
            partidas guardadas ni capturas donde salga el nombre de tu cuenta o
            tu correo.
          </li>
        </ul>
      </LegalSection>

      {LEGAL_ENTITY === "" ? null : (
        <LegalSection heading="A quién le escribes">
          <p>{LEGAL_ENTITY}.</p>
        </LegalSection>
      )}

      <LegalFooterNav current={PATH} />

      <JsonLd data={pageGraphJsonLd([{ name: TITLE, path: PATH }])} />
    </Container>
  );
}
