import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { MissableList } from "@/components/MissableList";
import { MissableTimeline } from "@/components/MissableTimeline";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { TrackerControls } from "@/components/Tracker";
import { getMissables, getManifest, getMissionGroups } from "@/lib/content";
import {
  missablesPageIsIndexable,
  summariseMissables,
} from "@/lib/missables";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const TITLE = "Contenido perdible en GTA 6: lo que puedes perder";
const DESCRIPTION =
  "Las misiones de GTA 6 no se pueden repetir, así que parte del contenido se pierde en esa partida. Cada aviso de esta página indica hasta qué punto está establecido.";
const PATH = "/que-se-puede-perder";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: missablesPageIsIndexable(getMissables()).indexable,
});

export default function MissablesPage() {
  const manifest = getManifest();
  const claims = getMissables();
  const summary = summariseMissables(claims);
  const chapters = getMissionGroups();

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        Lo que puedes perder
      </h1>
      <p className="mt-2 text-sm text-muted">
        GTA 6 no te deja repetir misiones, así que todo lo que dependa de una
        misión o de un capítulo se puede perder en esa partida. Por eso existe
        esta página, y también por eso es corta.
      </p>

      <p className="mt-2 mb-5 text-sm text-muted">
        Un aviso de contenido perdible lleva a actuar. Por uno solo, alguien
        repetirá veinte horas de juego o empezará de cero. Así que aquí no
        aparece nada que no respalde una fuente, y cuando las fuentes no
        coinciden la página lo dice en lugar de elegir la respuesta más
        alarmante.
      </p>

      {summary.total > 0 ? (
        <dl className="mb-5 grid grid-cols-3 gap-2 text-center">
          <Stat label="Permanentes" value={summary.permanent} tone="danger" />
          <Stat label="En disputa" value={summary.disputed} tone="warn" />
          <Stat label="Recuperables" value={summary.recoverable} tone="muted" />
        </dl>
      ) : null}

      {/*
       * The list answers "what can I lose". It cannot answer "how long have I
       * got", because "before Tourist Trap" means nothing until you know
       * Tourist Trap is the twentieth of twenty-two. One axis per chapter
       * answers that, and shows the thing a list structurally cannot: where
       * several windows shut on the same mission.
       *
       * Only chapters with two or more warnings get one. A single warning is
       * a sentence, and a chart of one bar is decoration.
       */}
      {chapters.some(
        (chapter) =>
          chapter.items.filter((item) => item.status === "active" && item.missable)
            .length >= 2,
      ) ? (
        <section className="mb-6">
          <h2 className="text-section">
            Cuánto margen tienes, capítulo a capítulo
          </h2>
          <p className="mt-1 text-sm text-muted">
            Cada barra va desde la misión que abre el plazo hasta la que lo
            cierra.
          </p>
          {chapters.map((chapter) => (
            <MissableTimeline key={chapter.id} chapter={chapter} />
          ))}
        </section>
      ) : null}

      <TrackerControls />

      <MissableList claims={claims} />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Lo que no está en esta lista, y por qué
        </h2>
        <p className="mt-2 text-muted">
          Una guía publica una lista mucho más larga: revistas sueltas en casas
          del capítulo 1, un refugio en un motel, dos cartas coleccionables de
          principio de partida y varios trabajos opcionales. La leímos el 21 de
          noviembre de 2026. Es una sola fuente, y ella misma marca algunas de
          sus entradas como afirmaciones de internet sin verificar.
        </p>
        <p className="mt-2 text-muted">
          No las hemos publicado como avisos. Que una sola fuente diga que algo
          se pierde para siempre no basta para mandar a alguien a repetir un
          capítulo, y nuestra propia regla exige tres publicaciones que
          coincidan antes de dar una cifra por sólida. Las tenemos registradas
          como pistas que volver a comprobar, no como hechos.
        </p>
        <p className="mt-2 text-muted">
          Hay dos cosas bien establecidas que vale la pena decir claramente de
          todos modos:{" "}
          <strong className="text-ink">las misiones no se pueden repetir</strong>,
          así que la misión final es un punto sin retorno para todo lo que te
          quede pendiente; y{" "}
          <strong className="text-ink">
            las misiones secundarias con tiempo límite
          </strong>{" "}
          pueden caducar mientras haces otra cosa.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          No hay informes de que nada de la lista del 100% se pueda perder
        </h2>
        <p className="mt-2 text-muted">
          Conviene saberlo si lo que buscas es el 100% oficial: no hay informes
          de que ninguno de los{" "}
          <Link
            href="/gta-6-100-por-ciento"
            className="font-medium hover:text-accent"
          >
            35 requisitos
          </Link>{" "}
          se pueda bloquear. La mayoría pide una parte y no todo, lo que deja
          margen para saltarte los más incómodos. El aviso en disputa de esta
          página es sobre un <em>trofeo</em>, que es un sistema aparte.
        </p>
      </section>

      <SubmitEvidence
        entityId="missables"
        entityName="la lista de lo que puedes perder"
        path={PATH}
        contentVersion={manifest.contentVersion}
      />

      {/* Drawn from what this page already establishes, including the
          three-state permanence model it is built on. */}
      <Faq path={PATH}
        entries={[
          {
            q: "¿Se puede perder algo necesario para el 100% en GTA 6?",
            a: "Las guías coinciden en que los 35 requisitos en sí se pueden terminar en modo libre después de la historia. Lo que sí se puede perder para siempre es otro contenido (algunas cosas secundarias ligadas a un capítulo o a un personaje), y eso es lo que recoge esta página.",
          },
          {
            q: "¿Qué significa 'en disputa' en esta página?",
            a: "Significa que las guías publicadas se contradicen sobre si algo se puede perder para siempre, y nadie lo ha aclarado. En lugar de elegir un bando, mostramos las dos versiones y lo marcamos como en disputa, para que decidas cuánta precaución tomar.",
          },
          {
            q: "¿Conviene guardar partidas separadas?",
            a: "Sí. GTA 6 no permite repetir misiones, así que una partida guardada a mano al principio y al final de cada capítulo es la única forma de volver atrás si se te escapa algo ligado a un capítulo.",
          },
          {
            q: "¿Hay algo que se pueda perder en la lista de trofeos?",
            a: "Hay informes de que al menos un trofeo está en riesgo, y aquí aparece señalado en lugar de escondido. Los 55 trofeos se cuentan aparte de la lista del 100%, así que un trofeo perdido no te impide llegar al 100%.",
          },
          {
            q: "¿Cómo se decide que algo se puede perder?",
            a: "Tiene que afirmarlo más de una guía, y cuando no coinciden se publica como en disputa en lugar de zanjarlo sin decir nada. Aquí no aparece nada solo porque lo dijera una única fuente.",
          },
        ]}
        heading="Preguntas sobre lo que se puede perder"
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "Lo que puedes perder", path: PATH }])} />
    </Container>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "danger" | "warn" | "muted";
}) {
  return (
    <div className="rounded-lg border border-line bg-surface px-2 py-2.5">
      <dt className="text-[11px] text-muted/70 uppercase">{label}</dt>
      <dd
        className={
          tone === "danger"
            ? "text-xl font-bold text-danger tabular-nums"
            : tone === "warn"
              ? "text-xl font-bold text-warn tabular-nums"
              : "text-xl font-bold tabular-nums"
        }
      >
        {value}
      </dd>
    </div>
  );
}
