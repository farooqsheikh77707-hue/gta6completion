"use client";

import { useState } from "react";

/**
 * A click-to-load YouTube embed.
 *
 * Nothing is requested from YouTube or Google until the visitor presses play:
 * no iframe, no thumbnail, no cookies. That matters for three reasons — the
 * pages already carry ~180 KB of JavaScript and an idle iframe would add far
 * more, a site that sets third-party cookies before consent is a problem in
 * several jurisdictions, and the written guide is the product here. The video
 * complements it rather than replacing it.
 *
 * The poster frame is deliberately NOT YouTube's thumbnail. Fetching
 * `img.youtube.com` on load would defeat the point, and re-hosting a creator's
 * thumbnail is not ours to do. So the placeholder is our own typography, with
 * the creator credited in text.
 *
 * `youtube-nocookie.com` is used once playback starts, and the link out is
 * always available for anyone who would rather not embed at all.
 */

export type VideoChapter = {
  /** Seconds from the start. */
  at: number;
  label: string;
  /** Chapters past this point give the story away. */
  spoiler?: boolean;
};

function timestamp(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function VideoEmbed({
  videoId,
  title,
  creator,
  chapters = [],
}: {
  videoId: string;
  title: string;
  creator: string;
  chapters?: readonly VideoChapter[];
}) {
  const [startAt, setStartAt] = useState<number | null>(null);
  const playing = startAt !== null;

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

  return (
    <section className="mt-8">
      <h2 className="text-section">
        La misión en vídeo
      </h2>
      <p className="mt-1 text-sm text-muted">
        Una partida completa de la misión, de {creator}. No se carga nada de
        YouTube hasta que pulses reproducir.
      </p>

      <div className="mt-4 overflow-hidden rounded-card border border-line bg-surface">
        {playing ? (
          <div className="aspect-video w-full">
            <iframe
              // nocookie host, and only ever rendered after a click.
              src={`https://www.youtube-nocookie.com/embed/${videoId}?start=${startAt}&autoplay=1&rel=0`}
              title={title}
              allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setStartAt(0)}
            // `hover:bg-surface`, not an "elevated" token — there is no such
            // token, and Tailwind drops an unknown utility silently, so the
            // hover did nothing. On a surface-2 element the house pair is
            // surface-2 -> surface (see ItemRow, PlaythroughSwitcher).
            className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-surface-2 p-6 text-center transition-colors hover:bg-surface"
          >
            <span className="flex size-14 items-center justify-center rounded-full border-2 border-accent text-accent">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-6"
                fill="currentColor"
              >
                <path d="M8 5.5v13l11-6.5z" />
              </svg>
            </span>
            <span className="font-display text-lg font-semibold text-ink">
              Reproducir la guía completa
            </span>
            <span className="text-sm text-muted">
              {title}, de {creator}
            </span>
            <span className="text-xs text-muted">
              Solo carga YouTube cuando pulses aquí
            </span>
          </button>
        )}
      </div>

      {chapters.length > 0 ? (
        <>
          <h3 className="mt-4 text-sm font-semibold text-ink">
            Ir a una parte
          </h3>
          {/* Whose timings these are matters: they are the creator's own
              published markers, not timings we measured. */}
          <p className="mt-0.5 text-xs text-muted">
            Marcas de capítulo tal como las publicó {creator}.
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {chapters.map((chapter) => (
              <li key={`${chapter.at}-${chapter.label}`}>
                <button
                  type="button"
                  onClick={() => setStartAt(chapter.at)}
                  className="row-tap flex items-center gap-2 rounded-card border border-line px-3 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
                >
                  <span className="tabular-nums text-accent-2">
                    {timestamp(chapter.at)}
                  </span>
                  {chapter.label}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <p className="mt-3 text-xs text-muted">
        <a
          href={watchUrl}
          rel="nofollow noopener"
          target="_blank"
          className="underline hover:text-ink"
        >
          Verla en YouTube
        </a>
        . El vídeo es de {creator} y se inserta desde YouTube, nunca se aloja aquí.
      </p>
    </section>
  );
}
