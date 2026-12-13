import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/Badge";
import { ShareViewTracker } from "@/components/ShareViewTracker";
import { COMPLETION_LABEL_TEXT, computeCompletion } from "@/lib/completion";
import { getAllGroups, getRegistry, toSlimGroups } from "@/lib/content";
import { formatCount } from "@/lib/locale";
import { displayName } from "@/lib/display-name";
import { firstParam, parseVersion } from "@/lib/share-params";
import { decodeSharePayload, shareErrorMessage, SHARE_VERSION } from "@/lib/share";
import { absoluteUrl } from "@/lib/site-config";
import { Container } from "@/components/Container";

/**
 * A read-only view of someone else's progress.
 *
 * Dynamic on purpose: generateMetadata has to write real og: tags into the
 * HTML, because Discord, Reddit and X do not run JavaScript.
 *
 * This route sits outside app/(tracker), so the progress provider is not
 * mounted here and nothing on this page can read or write the visitor's own
 * saved progress.
 */

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function decodeFrom(params: Awaited<SearchParams>) {
  const payload = firstParam(params.p);
  const decoded = decodeSharePayload(
    payload,
    parseVersion(params.v),
    getRegistry(),
  );
  return { payload, decoded };
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const { payload, decoded } = decodeFrom(await searchParams);

  // Never indexed, whatever the link contains.
  const robots = { index: false, follow: true } as const;

  if (!decoded.ok) {
    return {
      title: "Progreso compartido de GTA 6",
      description: "No se ha podido leer este enlace de progreso compartido.",
      robots,
    };
  }

  const overall = computeCompletion(
    toSlimGroups(getAllGroups()),
    new Set(decoded.checked),
  );

  const title = `Progreso compartido de GTA 6: ${overall.percent}% de los elementos conocidos`;
  const description = `${formatCount(overall.requiredCompleted)} de ${formatCount(overall.requiredEffectiveTotal)} elementos obligatorios conocidos marcados. Lleva el seguimiento de tu propio 100%, sin registrarte.`;
  const image = absoluteUrl(
    `/api/og?v=${SHARE_VERSION}&p=${encodeURIComponent(payload ?? "")}`,
  );

  return {
    title,
    description,
    robots,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function SharePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { decoded } = decodeFrom(await searchParams);

  if (!decoded.ok) {
    return (
      <Container>
        <div className="py-16 text-center">
          <h1 className="text-page-title">Este enlace está dañado</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            {shareErrorMessage(decoded.reason)}
          </p>
          <StartYourOwn />
          <ShareViewTracker outcome="damaged" />
        </div>
      </Container>
    );
  }

  const groups = toSlimGroups(getAllGroups());
  const overall = computeCompletion(groups, new Set(decoded.checked));
  const bars = overall.groups.filter(
    (group) => group.requiredEffectiveTotal > 0,
  );

  return (
    <Container>
      <h1 className="pt-6 text-page-title">
        Progreso compartido de GTA 6
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Alguien ha compartido contigo su progreso. Es una vista de solo
        lectura: tu propio progreso no se ha tocado.
      </p>

      <section className="rounded-lg border border-line bg-surface p-4">
        <div className="flex items-center gap-4">
          <span className="w-24 shrink-0 text-5xl leading-none font-bold tabular-nums">
            {overall.percent}%
          </span>

          <div className="min-w-0 flex-1">
            <div
              role="progressbar"
              aria-label="Progreso compartido de los elementos conocidos"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={overall.percent}
              className="h-2.5 overflow-hidden rounded-full bg-surface-2"
            >
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${overall.percent}%` }}
              />
            </div>

            <p className="mt-2 text-sm text-muted">
              {formatCount(overall.requiredCompleted)} de{" "}
              {formatCount(overall.requiredEffectiveTotal)} elementos
              obligatorios conocidos
            </p>

            <div className="mt-2">
              <Badge
                tone={
                  overall.label === "verified-100"
                    ? "accent"
                    : overall.label === "requirements-confirmed"
                      ? "neutral"
                      : "warn"
                }
              >
                {COMPLETION_LABEL_TEXT[overall.label]}
              </Badge>
            </div>
          </div>
        </div>
      </section>

      {bars.length > 0 ? (
        <ul className="mt-4 space-y-2.5">
          {bars.map((group) => (
            <li
              key={group.groupId}
              className="rounded-lg border border-line bg-surface px-3 py-2.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-medium">
                  {displayName(group.name)}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted">
                  {formatCount(group.requiredCompleted)}/
                  {formatCount(group.requiredEffectiveTotal)} ·{" "}
                  {group.percent}%
                </span>
              </div>

              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${group.percent}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
          Nada de este enlace coincide todavía con un elemento publicado en el
          sitio.
        </p>
      )}

      <StartYourOwn />
      <ShareViewTracker outcome="ok" />
    </Container>
  );
}

function StartYourOwn() {
  return (
    <div className="mt-6 text-center">
      <Link
        href="/"
        className="row-tap inline-flex items-center rounded bg-accent px-5 text-sm font-semibold text-bg transition-opacity hover:opacity-90"
      >
        Empieza el tuyo
      </Link>
      <p className="mt-2 text-xs text-muted">
        Gratis y sin registro. Tu progreso se queda en tu navegador.
      </p>
    </div>
  );
}
