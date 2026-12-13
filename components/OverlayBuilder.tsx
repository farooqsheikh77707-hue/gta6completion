"use client";

import { useState } from "react";

import { useProgress } from "@/components/ProgressProvider";
import { cx } from "@/lib/cx";
import {
  buildOverlayPath,
  OVERLAY_PANELS,
  OVERLAY_THEME_LABEL,
  OVERLAY_THEMES,
  OVERLAY_SIZES,
} from "@/lib/overlay";
import type { OverlayPanel, OverlaySize, OverlayTheme } from "@/lib/overlay";

/**
 * Builds a browser-source URL for OBS.
 *
 * It reuses `createShareLink` from the provider rather than encoding progress
 * again here, so an overlay and a share link can never disagree about what
 * the player has done — and the overlay inherits the same guarantee that only
 * registry items travel in the URL.
 */
export function OverlayBuilder() {
  const { shareLink, createShareLink, resetShareLink, checkedCount, ready } =
    useProgress();

  const [theme, setTheme] = useState<OverlayTheme>("transparent");
  const [size, setSize] = useState<OverlaySize>("m");
  const [panels, setPanels] = useState<OverlayPanel[]>([
    "requirements",
    "items",
  ]);
  const [copied, setCopied] = useState(false);

  const url =
    shareLink.status === "ready"
      ? new URL(
          buildOverlayPath(
            new URL(shareLink.url).searchParams.get("p") ?? "",
            Number(new URL(shareLink.url).searchParams.get("v") ?? 1),
            { theme, size, panels },
          ),
          window.location.origin,
        ).toString()
      : null;

  const togglePanel = (panel: OverlayPanel) =>
    setPanels((current) =>
      current.includes(panel)
        ? current.filter((entry) => entry !== panel)
        : [...current, panel],
    );

  return (
    <div className="rounded-lg border border-line bg-surface p-3">
      <Fieldset legend="Tema">
        {OVERLAY_THEMES.map((value) => (
          <Chip
            key={value}
            active={theme === value}
            onClick={() => {
              setTheme(value);
              setCopied(false);
            }}
          >
            {OVERLAY_THEME_LABEL[value]}
          </Chip>
        ))}
      </Fieldset>

      <Fieldset legend="Tamaño">
        {OVERLAY_SIZES.map((value) => (
          <Chip
            key={value}
            active={size === value}
            onClick={() => {
              setSize(value);
              setCopied(false);
            }}
          >
            {value === "s" ? "Pequeño" : value === "m" ? "Mediano" : "Grande"}
          </Chip>
        ))}
      </Fieldset>

      <Fieldset legend="Mostrar">
        {OVERLAY_PANELS.map((value) => (
          <Chip
            key={value}
            active={panels.includes(value)}
            onClick={() => {
              togglePanel(value);
              setCopied(false);
            }}
          >
            {value === "requirements"
              ? "100% oficial"
              : value === "items"
                ? "Elementos del Atlas"
                : "Trofeos"}
          </Chip>
        ))}
      </Fieldset>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={!ready || checkedCount === 0}
          onClick={() => {
            resetShareLink();
            setCopied(false);
            void createShareLink();
          }}
          className="row-tap rounded border border-accent/50 bg-accent/10 px-3 text-xs font-medium transition-colors hover:bg-accent/20 disabled:opacity-40"
        >
          {shareLink.status === "building"
            ? "Generando…"
            : url
              ? "Volver a generar con tu progreso actual"
              : "Generar la URL de mi overlay"}
        </button>

        {url ? (
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard
                .writeText(url)
                .then(() => setCopied(true))
                .catch(() => setCopied(false));
            }}
            className="row-tap rounded border border-line px-3 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            {copied ? "Copiada" : "Copiar URL"}
          </button>
        ) : null}
      </div>

      {ready && checkedCount === 0 ? (
        <p className="mt-2 text-xs text-muted">
          Marca algo primero: un overlay sin ningún progreso solo mostraría
          cero.
        </p>
      ) : null}

      {shareLink.status === "too-large" ? (
        <p className="mt-2 text-xs text-warn">
          Tu progreso es demasiado largo para caber en una URL ({shareLink.chars}{" "}
          caracteres). El overlay lleva el progreso dentro del propio enlace,
          así que de momento no hay forma de evitarlo.
        </p>
      ) : null}

      {url ? (
        <>
          <label className="mt-3 block">
            <span className="text-[11px] text-muted/70 uppercase">
              URL de la fuente de navegador
            </span>
            <textarea
              readOnly
              value={url}
              rows={3}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-1 w-full rounded border border-line bg-surface-2/40 px-2 py-1.5 font-mono text-xs outline-none"
            />
          </label>

          {shareLink.status === "ready" && shareLink.omittedCount > 0 ? (
            <p className="mt-1 text-xs text-muted">
              {shareLink.omittedCount}{" "}
              {shareLink.omittedCount === 1
                ? "elemento más reciente no ha cabido en el enlace y no se cuenta en el overlay."
                : "elementos más recientes no han cabido en el enlace y no se cuentan en el overlay."}
            </p>
          ) : null}

          <p className="mt-2 text-xs text-muted">
            Es una instantánea, no una emisión en directo: las cifras quedan
            fijadas en el momento en que lo generas. Vuelve a generarlo y
            actualiza la fuente en OBS cuando quieras ponerlo al día.
          </p>
        </>
      ) : null}
    </div>
  );
}

function Fieldset({
  legend,
  children,
}: {
  legend: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 first:mt-0">
      <legend className="sr-only">{legend}</legend>
      <span className="w-20 shrink-0 text-[11px] text-muted/70 uppercase">
        {legend}
      </span>
      {children}
    </fieldset>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
        active
          ? "border-accent/60 bg-accent/10 text-ink"
          : "border-line text-muted hover:bg-surface-2 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
