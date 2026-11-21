import type { Metadata } from "next";

import { LastVerified } from "@/components/InfoSections";
import { OverlayBuilder } from "@/components/OverlayBuilder";
import { getManifest } from "@/lib/data";
import { buildPageMetadata } from "@/lib/seo";
import { Container } from "@/components/Container";

const PATH = "/overlay-setup";

export const metadata: Metadata = buildPageMetadata({
  title: "GTA 6 Stream Overlay for OBS",
  description:
    "Build a browser-source overlay showing your GTA 6 100% progress on stream. No account, no plugin — one URL you paste into OBS.",
  path: PATH,
  // Original explanatory writing plus a working tool.
  indexable: true,
});

export default function OverlaySetupPage() {
  const manifest = getManifest();

  return (
    <Container>
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        Stream overlay
      </h1>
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
    </Container>
  );
}
