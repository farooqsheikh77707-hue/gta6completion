import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getCatalogueGroups, getManifest } from "@/lib/content";
import { catalogueGroupIsIndexable, hubIsIndexable } from "@/lib/indexable";
import { PATHS } from "@/lib/paths";
import { displayName } from "@/lib/display-name";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const TITLE = "Vehículos, animales y armas de GTA 6: cifras y listas";
const DESCRIPTION =
  "Cuántos vehículos, animales y armas hay en GTA 6, cuántos pide de verdad cada requisito del 100% y de qué se componen esos totales.";
const PATH = "/catalogo";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: hubIsIndexable(getCatalogueGroups(), catalogueGroupIsIndexable)
    .indexable,
});

export default function CataloguePage() {
  const manifest = getManifest();
  const groups = getCatalogueGroups();

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        Vehículos, animales y armas
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Las cosas que descubres, más que completar. Cada categoría muestra
        cuántos elementos hay, cuántos pide de verdad el requisito del 100% y
        cuál de esas cifras está respaldada.
      </p>

      <ul className="grid gap-3 sm:grid-cols-2">
        {groups.map((group) => {
          const optional = group.requiredFor100 === false;
          return (
            <li key={group.id}>
              <Link
                href={`/catalogo/${group.slug}`}
                className="block h-full rounded-lg border border-line bg-surface p-3 transition-colors hover:border-accent/50"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{displayName(group.name)}</span>
                  <span className="shrink-0 text-sm tabular-nums text-muted">
                    {group.total ?? "?"}
                  </span>
                </div>
                {group.blurb ? (
                  <p className="mt-1.5 line-clamp-3 text-xs text-muted">
                    {group.blurb}
                  </p>
                ) : null}
                {optional ? (
                  <p className="mt-1.5 text-[11px] text-muted/70">
                    No hace falta para el 100%
                  </p>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      {groups.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
          Aquí todavía no hay nada publicado.
        </p>
      ) : null}

      {/*
        Said at the top level rather than only inside each category.

        Somebody searching for one named vehicle lands here and finds a
        number. Telling them why, and where the site does list things one by
        one, is the difference between a page that looks unfinished and one
        that is being straight about what exists.
      */}
      {/*
        This section used to say the whole catalogue was counts rather than
        lists. Vehicles stopped being true the week 558 of them arrived with
        names and sources, so the page now distinguishes the one domain that
        has records from the two that still do not.
      */}
      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Cuáles son listas y cuáles son solo cifras
        </h2>
        <p className="mt-2 text-muted">
          Los vehículos son una lista.{" "}
          <Link href="/vehiculos" className="font-medium hover:text-accent">
            Los 558 tienen nombre
          </Link>
          : los 277 modelos base que cuentan para el 100% y los 281 standout
          únicos que no, cada uno con las guías que lo reportan y, donde alguien
          la ha publicado, su aparición.
        </p>
        <p className="mt-2 text-muted">
          Los animales y las armas siguen siendo cifras. Nadie ha publicado una
          lista verificada que los nombre uno a uno, y una lista de 255 nombres
          de animales inventados posicionaría bien y te haría perder el tiempo,
          así que no la hay. Pasarán a ser listas la semana en que existan
          registros reales.
        </p>
        <p className="mt-2 text-muted">
          Las otras partes de este sitio que nombran cada entrada son{" "}
          <Link href={PATHS.map} className="font-medium hover:text-accent">
            el mapa
          </Link>
          , con 4102 sitios;{" "}
          <Link href="/cartas" className="font-medium hover:text-accent">
            las cartas coleccionables
          </Link>
          , con las 480 e indicaciones para llegar a cada una, y{" "}
          <Link href={PATHS.missions} className="font-medium hover:text-accent">
            las misiones
          </Link>
          .
        </p>
      </section>

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: "Catálogo", path: PATH }])} />
    </Container>
  );
}
