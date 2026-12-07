import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LastVerified } from "@/components/InfoSections";
import { cardAvailability, cardLocation, timeLimitedCards } from "@/lib/cards";
import { getCards, getManifest } from "@/lib/content";
import { cardSetPath, PATHS, PENDING_PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import { ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";

/**
 * Which cards can actually be lost, and which only look like they can.
 *
 * The distinction is the whole point of the page. Four cards sit in places
 * that shut during the story, which is the kind of fact that gets repeated as
 * "four missable cards" and sends people restarting a playthrough. Three of
 * the four turn up somewhere else afterwards. Saying something is permanently
 * gone when it is not is the costliest mistake in this dataset, so the two
 * groups are separated and the reasoning is shown.
 */

const PATH = PATHS.cardsMissable;

export async function generateMetadata(): Promise<Metadata> {
  const entries = timeLimitedCards(getCards().sets);
  const risky = entries.filter((entry) => entry.missable);

  return buildPageMetadata({
    title: "Cartas coleccionables de GTA 6 que se pueden perder",
    description:
      `En GTA 6 hay ${entries.length} cartas coleccionables en sitios que se cierran durante la ` +
      `historia, pero solo ${risky.length} se pueden perder para siempre. Las demás vuelven a ` +
      `aparecer en otro lado. Aquí está cuál es cuál, y por qué.`,
    path: PATH,
    indexable: entries.length > 0,
  });
}

export default async function MissableCardsPage() {
  const cards = getCards();
  const manifest = getManifest();
  const entries = timeLimitedCards(cards.sets);
  const risky = entries.filter((entry) => entry.missable);
  const safe = entries.filter((entry) => !entry.missable);

  const faq = [
    {
      q: "¿Se pueden perder cartas coleccionables en GTA 6?",
      a:
        risky.length === 0
          ? "No se sabe de ninguna carta que se pierda para siempre, aunque unas cuantas están en " +
            "sitios que se cierran durante la historia y luego reabren o reaparecen."
          : `${risky.length === 1 ? "Una carta se puede" : `${risky.length} cartas se pueden`} perder ` +
            `en esa partida. ${entries.length} están en sitios que se cierran, pero las otras ` +
            `${safe.length} tienen un segundo sitio que sigue disponible después.`,
    },
    {
      q: "¿Tengo que empezar de nuevo si se me ha pasado una?",
      a:
        "Casi seguro que no. Lo que pide el 100% es terminar sets, y solo necesitas 15 de los " +
        "18. Una sola carta perdida en un set se arregla terminando otro set distinto.",
    },
    {
      q: "¿Se pierde una carta al venderla?",
      a:
        "No. Vender un duplicado en una casa de empeños mantiene el crédito en tu colección, " +
        "así que vender no te puede costar nada del completado.",
    },
  ];

  return (
    <Container width="content">
      <nav className="pt-6 text-xs text-muted">
        <Link href={PATHS.cards} className="hover:text-ink">
          {ui.nav.links.cards}
        </Link>{" "}
        / <span className="text-ink">Las que se pueden perder</span>
      </nav>

      <h1 className="mt-2 text-page-title">
        Cartas coleccionables de GTA 6 que se pueden perder
      </h1>
      <p className="mt-2 text-sm text-muted">
        {entries.length} cartas están en un sitio que se cierra durante la historia.
        Solo {risky.length} se pueden perder de verdad: las otras aparecen en
        otro lado después, y esta página dice cuáles.
      </p>

      {/* The reassurance goes above the warning on purpose: the common case is
          a player who has read "four missable cards" somewhere and is worried
          about a playthrough they have already spent hours on. */}
      <div className="mt-5 rounded-card border border-line bg-surface-2 p-4 text-sm">
        <h2 className="font-semibold text-ink">
          Perder una no te cuesta el 100%
        </h2>
        <p className="mt-1 text-muted">
          El completado cuenta sets terminados, no cartas, y necesitas 15 de los 18.
          Una carta perdida en un set se resuelve terminando otro set distinto.
          Nadie tiene que empezar de nuevo por una carta.
        </p>
      </div>

      {risky.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-section">
            Se pueden perder en esa partida
          </h2>
          {/*
            Two whole sentences, for one letter of difference.

            This read `Cógela{n === 1 ? "" : "s"}` -- the English plural
            idiom, which happens to give correct Spanish here, because the
            enclitic pronoun pluralises with the same -s. Correct by
            coincidence is still worth replacing: it is the one shape that
            makes the "no bolted-on English s" tripwire in
            tests/locale.test.ts unable to tell a working line from a broken
            one, and the next verb it is copied onto will not be so lucky.
          */}
          <p className="mt-1 text-sm text-muted">
            {risky.length === 1
              ? ui.cards.riskyBlurbOne
              : ui.cards.riskyBlurbMany}
          </p>
          <ul className="mt-3 space-y-2">
            {risky.map(({ entry }) => (
              <li
                key={`${entry.set.slug}-${entry.card.slug}`}
                className="rounded-card border border-accent/40 bg-surface-2 p-3 text-sm"
              >
                <span className="font-medium text-ink">
                  {entry.card.name}
                  {entry.card.variant === "Standard"
                    ? ""
                    : ` (${entry.card.variant})`}
                </span>
                <p className="mt-1 text-muted">
                  <span className="text-ink">{entry.card.region}</span> —{" "}
                  {cardLocation(entry.card, false)}
                </p>
                <p className="mt-1 text-muted">
                  <span className="font-semibold text-ink">{ui.cards.when} </span>
                  {cardAvailability(entry.card, false) ??
                    cards.defaultAvailability}
                </p>
                {entry.card.note ? (
                  <p className="mt-1 text-xs text-muted">{entry.card.note}</p>
                ) : null}
                <p className="mt-1 text-xs">
                  <Link
                    href={`${cardSetPath(entry.set.slug)}#${entry.card.slug}`}
                    className="text-accent hover:underline"
                  >
                    {entry.set.name}
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {safe.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-section">
            Parece que se pueden perder, pero no
          </h2>
          <p className="mt-1 text-sm text-muted">
            Estas están en sitios que se cierran, pero cada una tiene un segundo
            sitio reportado que sigue disponible. Aun así vale la pena cogerlas
            pronto: la alternativa suele estar más lejos.
          </p>
          <ul className="mt-3 space-y-2">
            {safe.map(({ entry }) => (
              <li
                key={`${entry.set.slug}-${entry.card.slug}`}
                className="rounded-card border border-line bg-surface p-3 text-sm"
              >
                <span className="font-medium text-ink">
                  {entry.card.name}
                  {entry.card.variant === "Standard"
                    ? ""
                    : ` (${entry.card.variant})`}
                </span>
                {entry.card.spawns.length > 1 ? (
                  <ul className="mt-1 space-y-0.5 text-muted">
                    {entry.card.spawns.map((spawn) => (
                      <li key={spawn.no}>
                        {spawn.kind === "primary"
                          ? `${ui.cards.spawnPrimary} `
                          : `${ui.cards.spawnAlternate} `}
                        {spawn.safeLocation ?? spawn.location}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-muted">
                    {cardLocation(entry.card, false)}
                  </p>
                )}
                {entry.card.note ? (
                  <p className="mt-1 text-xs text-muted">{entry.card.note}</p>
                ) : null}
                <p className="mt-1 text-xs">
                  <Link
                    href={`${cardSetPath(entry.set.slug)}#${entry.card.slug}`}
                    className="text-accent hover:underline"
                  >
                    {entry.set.name}
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-10 text-sm">
        <h2 className="text-section">
          Cómo decidimos cuál es cuál
        </h2>
        <p className="mt-2 max-w-2xl text-muted">
          Una carta cuenta como perdible cuando su sitio tiene fecha límite y
          ninguna guía reporta un segundo lugar donde encontrarla. Esa regla se
          aplica sobre los datos en vez de escribirse carta a carta, así que un
          sitio alternativo que se añada en una revisión futura saca la carta de
          la lista de avisos por sí solo. Cuando una guía dice de un sitio
          alternativo que está reportado pero sin confirmar, la nota de la
          propia carta lo dice.
        </p>
        <p className="mt-2 max-w-2xl text-muted">
          Hay una lista más amplia que cubre también misiones, actividades y
          trofeos:{" "}
          <Link
            href={PENDING_PATHS.missables}
            className="text-accent hover:underline"
          >
            todo lo que se puede perder para siempre en GTA 6
          </Link>
          .
        </p>
      </section>

      <Faq path={PATH} entries={faq} heading="Preguntas sobre las cartas que se pueden perder" />

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd
        data={pageGraphJsonLd([
          { name: ui.nav.links.cards, path: PATHS.cards },
          { name: "Las que se pueden perder", path: PATH },
        ])}
      />
    </Container>
  );
}
