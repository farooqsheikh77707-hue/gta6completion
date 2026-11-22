import type { Metadata } from "next";
import Link from "next/link";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { SubmitEvidence } from "@/components/SubmitEvidence";
import { JsonLd } from "@/components/JsonLd";
import { TrackerControls } from "@/components/Tracker";
import { Trophies } from "@/components/Trophies";
import { getManifest, getSources, getTrophies } from "@/lib/content";
import { trophiesPageIsIndexable } from "@/lib/indexable";
import { breadcrumbJsonLd, buildPageMetadata, formatDate } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site-config";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 Trophies & Achievements — Full List";
const DESCRIPTION =
  "All 55 GTA 6 trophies and achievements with their tiers and how each one unlocks, tracked separately from 100% completion. Hidden trophies stay covered until you choose to see them.";
const PATH = "/trophies";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  indexable: trophiesPageIsIndexable(getTrophies()).indexable,
});

export default function TrophiesPage() {
  const manifest = getManifest();
  const trophies = getTrophies();
  const sources = getSources();

  const active = trophies.filter((trophy) => trophy.status === "active");
  const hidden = active.filter((trophy) => trophy.hidden).length;
  const unknown = active.filter((trophy) => !trophy.requirement).length;

  return (
    <Container width="content">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        GTA 6 trophies &amp; achievements
      </h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        All {active.length} trophies, with how each one unlocks. Tracked on its
        own — earning trophies does not move your 100% completion figure, and
        the {hidden} hidden ones stay covered until you reveal them.
      </p>

      <TrackerControls />

      <Trophies trophies={trophies} />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">
          Why some trophies say nothing
        </h2>
        <p className="mt-2 text-muted">
          {unknown} of the {active.length} show only flavour text in game, and
          no source we read states what actually triggers them. Rather than
          guess, those rows say so. They will be filled in as the conditions
          are confirmed.
        </p>
        <p className="mt-2 text-muted">
          The tier and name of every trophy here is agreed by three
          independent lists. Individual unlock conditions are not always: where
          the sources disagree, the row carries a &ldquo;sources
          disagree&rdquo; tag with the detail.
        </p>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Missable trophies</h2>
        <p className="mt-2 text-muted">
          None are confirmed missable. One source raises a possible Chapter 1
          trap but states plainly that nobody has confirmed it, and the other
          two do not mention it — so it is recorded on that trophy as a
          disagreement rather than shown as a warning. We do not put up a
          missable warning on a maybe.
        </p>
      </section>

      {sources.length > 0 ? (
        <section className="mt-8 text-sm">
          <h2 className="text-base font-semibold">Sources</h2>
          <ul className="mt-2 space-y-1">
            {sources.map((source) => (
              <li key={source.id} className="text-muted">
                <a
                  href={source.url}
                  rel="nofollow noopener"
                  target="_blank"
                  className="hover:text-accent"
                >
                  {source.name}
                </a>
                <span className="text-muted/70">
                  {source.publishedAt
                    ? ` · dated ${formatDate(source.publishedAt)}`
                    : ""}
                  {" · checked "}
                  {formatDate(source.accessedAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="mt-8 text-sm">
        <Link
          href="/gta-6-100-percent-completion"
          className="font-medium hover:text-accent"
        >
          Track the 35 official 100% requirements →
        </Link>
      </p>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Can a trophy be missed?</h2>
        <p className="mt-2 text-muted">
          One is disputed. Two guides directly contradict each other about
          whether a Chapter 1 meditation is required for{" "}
          <strong className="text-ink">Positive Mental Attitude</strong>, and
          neither has shown it from gameplay. Doing that meditation is safe
          under both readings, so that is the advice.
        </p>
        <Link
          href="/missables"
          className="mt-1.5 inline-block font-medium hover:text-accent"
        >
          The full missables list →
        </Link>
      </section>

      <SubmitEvidence
        entityId="trophies"
        entityName="the trophy list"
        path={PATH}
        contentVersion={manifest.contentVersion}
      />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={breadcrumbJsonLd([{ name: "Trophies", path: PATH }])} />
      {active.length > 0 ? (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: TITLE,
            url: absoluteUrl(PATH),
            numberOfItems: active.length,
            // Hidden trophies are story spoilers, so they stay out of search
            // results for the same reason they stay covered on the page.
            itemListElement: active
              .filter((trophy) => !trophy.hidden)
              .map((trophy, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: trophy.name,
              })),
          }}
        />
      ) : null}
    </Container>
  );
}
