import type { Metadata } from "next";

import { LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { OverlayBuilder } from "@/components/OverlayBuilder";
import { getManifest } from "@/lib/data";
import { PENDING_PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

/*
 * The h1 rather than the meta title, because this string is both the WebPage
 * name and the last breadcrumb crumb, and a breadcrumb that prints "GTA 6
 * Stream Overlay for OBS" as its trailing step is a title pretending to be a
 * crumb. Still awaiting translation along with the rest of the tool pages.
 */
const NAME = "Stream overlay";
const DESCRIPTION =
  "Build a browser-source overlay showing your GTA 6 100% progress on stream. No account, no plugin — one URL you paste into OBS.";
const PATH = PENDING_PATHS.overlaySetup;

export const metadata: Metadata = buildPageMetadata({
  title: "GTA 6 Stream Overlay for OBS",
  description: DESCRIPTION,
  path: PATH,
  // Original explanatory writing plus a working tool.
  indexable: true,
});

export default function OverlaySetupPage() {
  const manifest = getManifest();

  return (
    <Container>
      <h1 className="pt-6 text-page-title">{NAME}</h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        A browser source for OBS showing your completion progress. No account,
        no plugin, and nothing installed — your progress travels inside the URL,
        the same way a share link does.
      </p>

      <OverlayBuilder />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Adding it in OBS</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
          <li>Sources → + → Browser.</li>
          <li>Paste the URL above.</li>
          <li>
            Set the size to roughly <strong className="text-ink">420 × 260</strong>{" "}
            for Medium. Small and Large scale from there.
          </li>
          <li>
            Leave <em>Shutdown source when not visible</em> off, so it does not
            reload every scene change.
          </li>
          <li>
            Use the <strong className="text-ink">Transparent</strong> theme and
            OBS will composite it straight over your gameplay, with no box
            around it.
          </li>
        </ol>
      </section>

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">What it does and does not do</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>
            <strong className="text-ink">Read-only.</strong> The overlay cannot
            change anyone&rsquo;s progress, including yours, and anyone opening
            the URL sees only the numbers in it.
          </li>
          <li>
            <strong className="text-ink">A snapshot, not a live feed.</strong>{" "}
            The numbers are fixed when you build the URL. Rebuild it and update
            the browser source to bring it up to date.
          </li>
          <li>
            <strong className="text-ink">No account, no tracking.</strong> There
            is no server state behind it, so there is nothing to sign in to and
            nothing stored about your stream.
          </li>
          <li>
            It shows the active playthrough only, and never blends two of them.
          </li>
        </ul>
      </section>

      <LastVerified updatedAt={manifest.updatedAt} />

      {/*
        This was the one real page on the site with no WebPage node. Not
        because anybody decided it should not have one: it was the only page
        that never had a breadcrumb either, so when every breadcrumb call site
        moved onto the page graph, there was nothing here to convert. A page
        outside the graph is a page a crawler reads as unrelated to the site
        it was served from.

        No mainEntity. The page is a tool, and what it builds is a URL, not an
        entity worth a node.
      */}
      <JsonLd
        data={pageGraphJsonLd([{ name: NAME, path: PATH }], {
          description: DESCRIPTION,
          dateModified: manifest.updatedAt,
        })}
      />
    </Container>
  );
}
