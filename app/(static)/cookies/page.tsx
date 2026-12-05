import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { JsonLd } from "@/components/JsonLd";
import {
  ContactLine,
  LegalFooterNav,
  LegalHeader,
  LegalSection,
  Out,
} from "@/components/Legal";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { ADS_ENABLED, ANALYTICS_ENABLED, siteConfig } from "@/lib/site-config";

const TITLE = "Cookie Policy";
const DESCRIPTION =
  "Every cookie and browser storage key this GTA 6 tracker can set, what each one is for, and how to clear or refuse them. The tracker itself sets no cookies.";
const PATH = "/cookies";

export const metadata: Metadata = buildPageMetadata({
  title: `${TITLE} – ${siteConfig.brand}`,
  description: DESCRIPTION,
  path: PATH,
  indexable: true,
});

/**
 * The cookie policy.
 *
 * Deliberately a list of real keys rather than a list of categories. Every
 * name below is one this codebase actually writes, which means the page can be
 * checked against the source — and when a key is added or renamed, the honest
 * thing is to change this page in the same commit.
 *
 * The distinction the page keeps making — cookie versus local storage — is not
 * pedantry. Cookies travel with every request; these keys never leave the
 * device. A reader deciding whether to trust the tracker deserves to know
 * which kind they are being asked about.
 */

type Row = {
  name: string;
  kind: string;
  purpose: string;
  life: string;
};

/** What the tracker itself writes. None of it is a cookie. */
const OWN_STORAGE: readonly Row[] = [
  {
    name: "gta6-progress",
    kind: "IndexedDB (database gta6-tracker), with local storage as a fallback",
    purpose:
      "Your ticked items, counter values, playthroughs and settings — including spoiler protection. This is the tracker.",
    life: "Until you delete it",
  },
  {
    name: "gta6-progress-backup",
    kind: "Local storage",
    purpose:
      "A rolling copy of the above, so a failed save or a bad import can be undone.",
    life: "Until you delete it",
  },
  {
    name: "gta6-progress-replaced",
    kind: "Local storage",
    purpose:
      "The progress that an import replaced, kept so the import can be reversed.",
    life: "Until you delete it",
  },
  {
    name: "gta6-cards",
    kind: "Local storage",
    purpose: "Which collectible cards you have ticked.",
    life: "Until you delete it",
  },
  {
    name: "gta6-vehicles",
    kind: "Local storage",
    purpose: "Which vehicles you have ticked.",
    life: "Until you delete it",
  },
  {
    name: "gta6-theme",
    kind: "Local storage",
    purpose:
      "Light or dark. Read before the page paints, so the site does not flash the wrong colour at you.",
    life: "Until you delete it",
  },
  {
    name: "gta6-backup-reminder",
    kind: "Local storage",
    purpose: "When you were last reminded to export a backup.",
    life: "Until you delete it",
  },
  {
    name: "gta6-storage-probe",
    kind: "Local storage",
    purpose:
      "A one-off test write, used to find out whether saving works in your browser before the tracker promises that it does. Removed immediately.",
    life: "Deleted the moment it is read",
  },
];

export default function CookiesPage() {
  return (
    <Container>
      <LegalHeader
        title="Cookie policy"
        summary="The full list of what this site stores in your browser, name by name, and how to get rid of any of it."
      />

      <LegalSection heading="The short version">
        <p>
          The tracker sets <strong>no cookies</strong>. It saves your progress
          using local storage and IndexedDB, which stay on your device and are
          never sent with a web request.
        </p>
        <p>
          {ADS_ENABLED
            ? "Cookies on this site come from Google, which serves the ads."
            : "Cookies will appear here only when advertising is switched on, and they will be Google's, not ours."}{" "}
          {ANALYTICS_ENABLED
            ? "The visit counter is cookieless."
            : "No measurement script is loaded at the moment."}
        </p>
      </LegalSection>

      <LegalSection heading="Cookies versus browser storage">
        <p>
          These are two different things, and the difference matters.
        </p>
        <p>
          A <strong>cookie</strong> is attached to every request your browser
          makes to a site, so a server sees it. That is what makes cookies
          useful for tracking people.
        </p>
        <p>
          <strong>Local storage</strong> and <strong>IndexedDB</strong> are a
          private drawer in your browser. Code running on the page can read
          them; nothing is attached to a request, and no server receives them
          unless a page deliberately sends them. This tracker does not send
          them.
        </p>
      </LegalSection>

      <LegalSection heading="What this site stores itself">
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line text-ink">
                <th className="py-2 pr-3 font-semibold">Name</th>
                <th className="py-2 pr-3 font-semibold">Kind</th>
                <th className="py-2 pr-3 font-semibold">What it is for</th>
                <th className="py-2 font-semibold">How long</th>
              </tr>
            </thead>
            <tbody>
              {OWN_STORAGE.map((row) => (
                <tr key={row.name} className="border-b border-line/60">
                  <td className="py-2 pr-3 align-top font-mono text-[11px] text-ink">
                    {row.name}
                  </td>
                  <td className="py-2 pr-3 align-top">{row.kind}</td>
                  <td className="py-2 pr-3 align-top">{row.purpose}</td>
                  <td className="py-2 align-top">{row.life}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3">
          Every one of these is needed for the tracker to do its job. None of
          them is used to advertise to you or to recognise you on another site.
        </p>
      </LegalSection>

      <LegalSection heading="Advertising cookies">
        <p>
          {ADS_ENABLED
            ? "Ads here are served by Google AdSense, and Google sets cookies to do that."
            : "When advertising is switched on it will be Google AdSense, and Google will set cookies to serve the ads. Nothing of the kind is set today."}{" "}
          Those cookies are Google&rsquo;s, not ours: we cannot read them and we
          cannot list them, because Google can change them at any time.
        </p>
        <p>What they are used for:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>choosing which ad to show you;</li>
          <li>
            choosing ads based on your earlier visits to this site or other
            sites, which is what &ldquo;personalised&rdquo; means;
          </li>
          <li>limiting how often you see the same ad;</li>
          <li>spotting invalid clicks and fraud.</li>
        </ul>
        <p>
          You can turn personalisation off without leaving the site working any
          less well:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <Out href="https://www.google.com/settings/ads">
              Google Ads Settings
            </Out>{" "}
            — turn off personalised ads across Google&rsquo;s services.
          </li>
          <li>
            <Out href="https://www.aboutads.info/choices/">
              aboutads.info/choices
            </Out>{" "}
            — opt out of many ad networks at once.
          </li>
          <li>
            <Out href="https://www.youronlinechoices.eu/">
              youronlinechoices.eu
            </Out>{" "}
            — the same thing, for Europe.
          </li>
          <li>
            <Out href="https://policies.google.com/technologies/partner-sites">
              How Google uses information from sites that use its services
            </Out>{" "}
            — Google&rsquo;s own explanation.
          </li>
        </ul>
      </LegalSection>

      <LegalSection heading="Consent, if the law where you are requires it">
        <p>
          In Europe, the UK and anywhere else with the same rule, a notice is
          shown before any advertising or personalisation cookie is set, and
          nothing of that kind is set until you choose. You can change your mind
          later from the same notice.
        </p>
        <p>
          Refusing costs you nothing here. Every feature — the checklist, the
          map, share links, exports — works without a single cookie, because
          your progress is kept by your own browser.
        </p>
      </LegalSection>

      <LegalSection heading="How to clear or block all of it">
        <p>
          <strong>Clearing what this site stored.</strong> Use your
          browser&rsquo;s &ldquo;clear site data&rdquo; or &ldquo;cookies and
          site data&rdquo; option for this site. That deletes everything in the
          table above.
        </p>
        <p>
          One warning worth reading twice: that also deletes your progress, and
          there is no copy of it anywhere else.{" "}
          <Link href="/" className="text-accent hover:underline">
            Export a backup
          </Link>{" "}
          first if you want to keep it.
        </p>
        <p>
          <strong>Blocking cookies.</strong> Every browser can block
          third-party cookies, and most now do by default. Blocking them does
          not break anything on this site.
        </p>
        <p>
          Private or incognito windows throw all of it away when you close
          them, progress included.
        </p>
      </LegalSection>

      <LegalSection heading="Changes">
        <p>
          If a storage key is added, renamed or dropped, this table changes with
          it, and the date at the top moves. The list is meant to be checkable
          against the site, not a summary of it.
        </p>
      </LegalSection>

      <LegalSection heading="Contact">
        <ContactLine />
      </LegalSection>

      <LegalFooterNav current={PATH} />

      <JsonLd data={breadcrumbJsonLd([{ name: TITLE, path: PATH }])} />
    </Container>
  );
}
