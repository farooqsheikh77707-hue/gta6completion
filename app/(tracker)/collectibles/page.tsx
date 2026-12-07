import type { Metadata } from "next";

import {
  LastVerified,
  MethodologySummary,
  RelatedCategories,
} from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { Tracker, TrackerControls } from "@/components/Tracker";
import {
  getAllGroups,
  getCollectibleGroups,
  getManifest,
  toSlimGroups,
} from "@/lib/content";
import { hubIsIndexable } from "@/lib/indexable";
import {
  buildPageMetadata,
  formatDate,
  itemListJsonLd,
} from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { CategoryCards } from "@/components/CategoryCards";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 Collectibles Checklist & Tracker";
// Was "with a checkbox per item, location hints" — neither of which exists
// yet. A description that promises what the page does not have is the kind
// of thing that gets a result clicked once and never again.
const DESCRIPTION =
  "All nine GTA 6 collectible categories that count toward 100%, how many of each you need, and what is known about finding them.";
const PATH = "/collectibles";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // The hub qualifies as soon as one category does.
  indexable: hubIsIndexable(getCollectibleGroups()).indexable,
});

export default function CollectiblesPage() {
  const manifest = getManifest();
  const collectibles = getCollectibleGroups();

  // Is there a single thing on this page a visitor could tick?
  const anyTrackable = collectibles.some((group) =>
    group.items.some((item) => item.status === "active"),
  );

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">
        GTA 6 Collectibles Checklist &amp; Tracker
      </h1>
      <p className="mt-2 text-sm text-muted">
        {anyTrackable
          ? "Tick each one off as you find it. Where a full total is not confirmed yet, the count says so rather than guessing."
          : "Nine categories count toward 100%. Nobody has published a full list of individual locations for any of them yet, so there is nothing to tick — what we do have is written up per category."}
      </p>

      {/* The checklist interface only appears when there is something to
          tick. Rendering a search box, a filter row and a 0% progress bar
          over nine empty categories made the page look broken. */}
      {anyTrackable ? (
        <>
          <TrackerControls />

          <Tracker
            allGroups={toSlimGroups(getAllGroups())}
            displayGroups={collectibles}
            lastVerified={formatDate(manifest.updatedAt)}
          />
        </>
      ) : (
        <CategoryCards
          groups={collectibles}
          hrefFor={(group) =>
            group.slug ? `/collectibles/${group.slug}` : null
          }
        />
      )}

      {collectibles.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface px-3 py-8 text-center text-sm text-muted">
          No collectible categories are published yet. They appear here as
          players confirm them and we verify them in game.
        </p>
      ) : null}

      <RelatedCategories categories={collectibles} />
      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={itemListJsonLd(TITLE, PATH, collectibles)} />
      <JsonLd data={pageGraphJsonLd([{ name: "Collectibles", path: PATH }])} />
    </Container>
  );
}
