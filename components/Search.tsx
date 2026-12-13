"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Badge, VERIFICATION_LABEL } from "@/components/Badge";
import { useProgress } from "@/components/ProgressProvider";
import { track } from "@/lib/analytics";
import { cx } from "@/lib/cx";
import { formatCount } from "@/lib/locale";
import { displayName } from "@/lib/display-name";
import {
  EMPTY_FILTERS,
  facetOptions,
  search,
  SEARCH_KIND_LABEL,
} from "@/lib/search-core";
import type {
  FacetOption,
  SearchDocument,
  SearchFilters,
  SearchKind,
  SearchResult,
} from "@/lib/search-core";
import { isConfirmed } from "@/lib/types";
import type { VerificationStatus } from "@/lib/types";

/**
 * Site-wide search.
 *
 * The index is fetched once, on the first keystroke, so no other page pays for
 * it. Everything after that is local: a few hundred entities ranked in well
 * under a frame, with no request per keystroke and nothing to debounce.
 *
 * Progress state comes from the tracker's own provider, so a result shows
 * whether you have already ticked that entity off, and the completion filter
 * means the same thing here as it does on a checklist.
 */

const RESULT_LIMIT = 60;

/** A category or chapter name as stored in the index, in Spanish. */
function categoryLabel(name: string): string {
  if (name === "Trophies") return "Trofeos";
  return displayName(name.replace(/^Chapter (\d+):/, "Capítulo $1:"));
}

type IndexState =
  | { status: "idle" }
  | { status: "ready"; documents: SearchDocument[] }
  | { status: "failed" };

const NO_DOCUMENTS: SearchDocument[] = [];

export function Search({ initialQuery }: { initialQuery: string }) {
  const { checked, settings, ready } = useProgress();

  const [query, setQuery] = useState(initialQuery);
  const [filters, setFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const [index, setIndex] = useState<IndexState>({ status: "idle" });
  /** Set the moment the box is touched, or straight away for a ?q= link. */
  const [wanted, setWanted] = useState(() => initialQuery.trim() !== "");
  const reported = useRef<string>("");

  const load = useCallback(() => setWanted(true), []);

  // The fetch is the external system this effect synchronises with; state is
  // only ever set from its callback, never synchronously in the body.
  useEffect(() => {
    if (!wanted || index.status !== "idle") return;

    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch("/search-index.json");
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const file = (await response.json()) as {
          documents: SearchDocument[];
        };
        if (!cancelled) setIndex({ status: "ready", documents: file.documents });
      } catch {
        if (!cancelled) setIndex({ status: "failed" });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [index.status, wanted]);

  const documents = useMemo(
    () => (index.status === "ready" ? index.documents : NO_DOCUMENTS),
    [index],
  );

  const loading = wanted && index.status === "idle";

  const options = useMemo(() => facetOptions(documents), [documents]);

  const results = useMemo(
    () =>
      documents.length === 0
        ? []
        : search(
            documents,
            query,
            filters,
            { spoilersOn: settings.spoilers, checked },
            { limit: RESULT_LIMIT },
          ),
    [checked, documents, filters, query, settings.spoilers],
  );

  // One event per settled query, not one per keystroke.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === "" || index.status !== "ready") return;

    const timer = setTimeout(() => {
      if (reported.current === trimmed) return;
      reported.current = trimmed;
      track("search_performed", { results: results.length });
    }, 800);

    return () => clearTimeout(timer);
  }, [index.status, query, results.length]);

  const hasQuery = query.trim() !== "";
  const filtersActive =
    filters.completion !== "any" ||
    filters.kinds.length +
      filters.categories.length +
      filters.regions.length +
      filters.chapters.length +
      filters.characters.length +
      filters.classNames.length +
      filters.groups.length +
      filters.verification.length >
      0;

  return (
    <div>
      <label htmlFor="site-search" className="sr-only">
        Buscar en todo
      </label>
      <input
        id="site-search"
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          load();
        }}
        onFocus={load}
        placeholder="Busca misiones, coleccionables, trofeos, requisitos…"
        autoComplete="off"
        className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[16px] outline-none focus:border-accent/60"
      />

      <Filters
        filters={filters}
        options={options}
        onChange={setFilters}
        disabled={index.status !== "ready"}
      />

      {index.status === "failed" ? (
        <p className="mt-4 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2.5 text-sm">
          No se ha podido cargar el índice de búsqueda.{" "}
          <button
            type="button"
            onClick={() => setIndex({ status: "idle" })}
            className="font-medium underline hover:text-accent"
          >
            Inténtalo de nuevo
          </button>
          , o usa las páginas de cada sección en el menú de arriba.
        </p>
      ) : null}

      {loading ? (
        <p className="mt-4 text-sm text-muted">Cargando el índice…</p>
      ) : null}

      {index.status === "ready" && (hasQuery || filtersActive) ? (
        <Results results={results} ready={ready} />
      ) : null}

      {index.status === "ready" && !hasQuery && !filtersActive ? (
        <p className="mt-4 text-sm text-muted">
          Puedes buscar entre {formatCount(documents.length)} entradas: todas
          las misiones, coleccionables, actividades y entradas del catálogo que
          hemos publicado, además de los 35 requisitos oficiales y los 55
          trofeos. Las palabras incompletas y las faltas de ortografía no son un
          problema.
        </p>
      ) : null}
    </div>
  );
}

function Results({
  results,
  ready,
}: {
  results: SearchResult[];
  ready: boolean;
}) {
  if (results.length === 0) {
    return (
      <p className="mt-4 rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
        No hay resultados. El modo sin spoilers oculta los nombres de las
        misiones que no has marcado, así que solo se encuentran por su capítulo
        y número hasta que los muestres.
      </p>
    );
  }

  return (
    <>
      <p className="mt-4 mb-2 text-xs text-muted">
        {results.length === RESULT_LIMIT
          ? `Primeros ${RESULT_LIMIT} resultados`
          : `${results.length} resultado${results.length === 1 ? "" : "s"}`}
      </p>

      <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
        {results.map((result) => (
          <ResultRow key={result.doc.id} result={result} ready={ready} />
        ))}
      </ul>
    </>
  );
}

function ResultRow({
  result,
  ready,
}: {
  result: SearchResult;
  ready: boolean;
}) {
  const { doc, label, checked, matchedOn } = result;
  const href = doc.anchor ? `${doc.href}#${doc.anchor}` : doc.href;

  const verification = doc.facets.verification;

  return (
    <li>
      <Link
        href={href}
        className="row-tap flex items-start gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span
              className={cx(
                "text-[15px] leading-snug",
                checked && "text-muted line-through",
              )}
            >
              {label}
            </span>
            <span className="text-[11px] text-muted/80">
              {SEARCH_KIND_LABEL[doc.facets.kind]}
            </span>
          </span>

          {doc.facets.category && doc.facets.category !== label ? (
            <span className="mt-0.5 block text-xs text-muted">
              {[categoryLabel(doc.facets.category), doc.facets.region]
                .filter(Boolean)
                .join(" · ")}
            </span>
          ) : null}

          {doc.text ? (
            <span className="mt-0.5 block line-clamp-2 text-xs text-muted/80">
              {doc.text}
            </span>
          ) : null}

          {/* Why an unexpected result is here. */}
          {matchedOn === "fuzzy" ? (
            <span className="mt-0.5 block text-[11px] text-muted/70">
              Coincidencia aproximada con el nombre
            </span>
          ) : matchedOn === "text" ? (
            <span className="mt-0.5 block text-[11px] text-muted/70">
              Coincide con nuestras notas, no con el nombre
            </span>
          ) : null}
        </span>

        <span className="flex shrink-0 flex-col items-end gap-1">
          {/* `ready` guards against claiming "not done" before storage is read. */}
          {ready && doc.trackable ? (
            <Badge tone={checked ? "accent" : "neutral"}>
              {checked ? "Hecho" : "Sin hacer"}
            </Badge>
          ) : null}

          {doc.location ? <Badge>En el mapa</Badge> : null}

          {verification && !isConfirmed(verification) ? (
            <span className="text-[10px] text-muted/70">
              {VERIFICATION_LABEL[verification]}
            </span>
          ) : null}
        </span>
      </Link>

      {doc.trackedVia ? (
        <p className="px-3 pb-2 text-[11px] text-muted/70">
          Cuenta a través de un requisito del 100%:{" "}
          <Link
            href={`/gta-6-100-por-ciento#${doc.trackedVia}`}
            className="underline hover:text-accent"
          >
            anota tu cifra allí
          </Link>
        </p>
      ) : null}
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/* Filters                                                                    */
/* -------------------------------------------------------------------------- */

function Filters({
  filters,
  options,
  onChange,
  disabled,
}: {
  filters: SearchFilters;
  options: ReturnType<typeof facetOptions>;
  onChange: (next: SearchFilters) => void;
  disabled: boolean;
}) {
  if (disabled) return null;

  const toggle = <K extends keyof SearchFilters>(
    key: K,
    value: string,
  ): void => {
    const current = filters[key] as unknown as string[];
    const next = current.includes(value)
      ? current.filter((entry) => entry !== value)
      : [...current, value];

    onChange({ ...filters, [key]: next } as SearchFilters);
  };

  return (
    <div className="mt-3 space-y-2.5">
      <FacetRow
        label="Tipo"
        options={options.kinds}
        selected={filters.kinds}
        onToggle={(value) => toggle("kinds", value)}
        format={(value) => SEARCH_KIND_LABEL[value as SearchKind]}
      />
      <FacetRow
        label="Capítulo"
        options={options.chapters}
        selected={filters.chapters}
        onToggle={(value) => toggle("chapters", value)}
        format={categoryLabel}
      />
      <FacetRow
        label="Personaje"
        options={options.characters}
        selected={filters.characters}
        onToggle={(value) => toggle("characters", value)}
        format={(value) => (value === "jason" ? "Jason" : value === "lucia" ? "Lucia" : value)}
      />
      <FacetRow
        label="Categoría"
        options={options.categories}
        selected={filters.categories}
        onToggle={(value) => toggle("categories", value)}
        format={categoryLabel}
        max={12}
      />
      <FacetRow
        label="Región"
        options={options.regions}
        selected={filters.regions}
        onToggle={(value) => toggle("regions", value)}
      />
      {/* Vehicle class and animal group appear here the moment per-item data
          for them exists; nothing is invented to fill them in. */}
      <FacetRow
        label="Clase"
        options={options.classNames}
        selected={filters.classNames}
        onToggle={(value) => toggle("classNames", value)}
      />
      <FacetRow
        label="Grupo"
        options={options.groups}
        selected={filters.groups}
        onToggle={(value) => toggle("groups", value)}
      />
      <FacetRow
        label="Verificación"
        options={options.verification}
        selected={filters.verification}
        onToggle={(value) => toggle("verification", value)}
        format={(value) => VERIFICATION_LABEL[value as VerificationStatus]}
      />

      <fieldset className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <legend className="sr-only">Tu progreso</legend>
        <span className="w-20 shrink-0 text-[11px] text-muted/70 uppercase">
          Progreso
        </span>
        {(["any", "remaining", "completed"] as const).map((value) => (
          <Chip
            key={value}
            active={filters.completion === value}
            onClick={() => onChange({ ...filters, completion: value })}
          >
            {value === "any"
              ? "Todo"
              : value === "remaining"
                ? "Sin hacer"
                : "Hecho"}
          </Chip>
        ))}
      </fieldset>
    </div>
  );
}

/**
 * One facet. Rendered only when it has values, so a filter never appears that
 * cannot narrow anything.
 */
function FacetRow({
  label,
  options,
  selected,
  onToggle,
  format,
  max = 8,
}: {
  label: string;
  options: FacetOption[];
  selected: readonly string[];
  onToggle: (value: string) => void;
  format?: (value: string) => string;
  max?: number;
}) {
  const [expanded, setExpanded] = useState(false);

  if (options.length === 0) return null;

  const shown = expanded ? options : options.slice(0, max);

  return (
    <fieldset className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <legend className="sr-only">{label}</legend>
      <span className="w-20 shrink-0 text-[11px] text-muted/70 uppercase">
        {label}
      </span>

      {shown.map((option) => (
        <Chip
          key={option.value}
          active={selected.includes(option.value)}
          onClick={() => onToggle(option.value)}
        >
          {format ? format(option.value) : option.value}{" "}
          <span className="tabular-nums opacity-60">{option.count}</span>
        </Chip>
      ))}

      {options.length > max ? (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="text-[11px] text-muted underline hover:text-accent"
        >
          {expanded ? "menos" : `+${options.length - max} más`}
        </button>
      ) : null}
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
