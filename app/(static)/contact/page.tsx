import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/Container";
import { JsonLd } from "@/components/JsonLd";
import {
  ContactLine,
  LegalFooterNav,
  LegalHeader,
  LegalSection,
} from "@/components/Legal";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { CONTACT_EMAIL, LEGAL_ENTITY, siteConfig } from "@/lib/site-config";
import { submissionDestination } from "@/lib/submission";

const TITLE = "Contact";
const DESCRIPTION =
  "How to report a mistake on this GTA 6 completion tracker, ask about reusing its data, or raise a rights or privacy question.";
const PATH = "/contact";

export const metadata: Metadata = buildPageMetadata({
  title: `${TITLE} – ${siteConfig.brand}`,
  description: DESCRIPTION,
  path: PATH,
  indexable: true,
});

/**
 * Contact.
 *
 * AdSense review wants a way to reach whoever runs the site, and so does
 * anybody with a correction. What it does not get is a form that posts
 * somewhere: app/api/submissions exists but is deliberately unimplemented, so a
 * form here would be a box that swallows what people type. The honest version
 * is a page that routes each kind of message to something that actually works.
 *
 * The email address comes from NEXT_PUBLIC_CONTACT_EMAIL. Until that is set
 * the page says there is none rather than printing an address that bounces.
 */
export default function ContactPage() {
  // A message can only arrive if there is somewhere for it to arrive. With
  // neither an address nor a submission destination configured, the report
  // form composes and copies but delivers nothing — so the page says that
  // plainly instead of promising that every message is read.
  const reachable = CONTACT_EMAIL !== "" || submissionDestination() !== null;

  return (
    <Container>
      <LegalHeader
        title="Contact"
        summary="Corrections, reuse requests, rights questions. Here is the fastest route for each."
      />

      <LegalSection heading="Reporting a mistake — the fast way">
        <p>
          Go to the page with the problem on it and open the{" "}
          <strong>&ldquo;Something wrong?&rdquo;</strong> panel at the bottom.
          Pick what kind of report it is, say what you saw, and it builds a tidy
          report that already includes the page, the item and the version of the
          data you were looking at.
        </p>
        <p>
          That context is why this route is better than an email. A report
          saying &ldquo;the stunt jump count is wrong&rdquo; takes a long time to
          act on; the same report with the page and the version attached takes a
          minute.
        </p>
        <p>
          It helps enormously if you say <em>how</em> you know — what you did in
          game, on which platform, and after which update.
        </p>
      </LegalSection>

      <LegalSection heading="Anything else">
        <ContactLine />
        {reachable ? null : (
          <p>
            Being straight about it: with no address published and no
            destination wired up, the form composes your report but cannot
            deliver it. Opening a real route in is the next job on this page.
            Until it exists, keep what you wrote — it will still be worth
            sending.
          </p>
        )}
      </LegalSection>

      <LegalSection heading="What to expect">
        <p>
          This is one person&rsquo;s side project, not a support desk.{" "}
          {reachable
            ? "Every message is read. Not every message gets a reply, and a correction usually shows up as a changed page rather than as an email back to you — watch the"
            : "Once there is a route in, every message will be read, and a correction will usually show up as a changed page rather than as a reply — watch the"}{" "}
          <Link href="/changelog" className="text-accent hover:underline">
            changelog
          </Link>
          .
        </p>
        <p>
          A correction is only marked as checked by a reviewer who has seen it
          in game. So a well-evidenced report can still sit for a while before
          it changes a label. That is the slow part working as intended.
        </p>
      </LegalSection>

      <LegalSection heading="Rights holders">
        <p>
          If you represent Rockstar Games, Take-Two Interactive, or any site
          whose work is cited here, and you want something removed or changed,
          say so and it will be dealt with promptly. Please include the exact
          page and what the problem is. There is nothing to argue about.
        </p>
        <p>
          {siteConfig.disclaimer} No official logo or artwork is used, and no
          text is copied from other sites.
        </p>
      </LegalSection>

      <LegalSection heading="Privacy and data requests">
        <p>
          Worth knowing before you write: your progress is stored by your own
          browser and never sent here, there is no account, and we hold no
          profile of you. For most data requests the honest answer is that there
          is nothing on file to produce or delete.
        </p>
        <p>
          You can delete everything yourself by clearing this site&rsquo;s data
          in your browser.{" "}
          <Link href="/privacy" className="text-accent hover:underline">
            The privacy policy
          </Link>{" "}
          sets out the detail, and the{" "}
          <Link href="/cookies" className="text-accent hover:underline">
            cookie policy
          </Link>{" "}
          lists every key by name.
        </p>
      </LegalSection>

      <LegalSection heading="Please do not send">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            leaked, datamined or unreleased material — it will not be published;
          </li>
          <li>
            personal details about yourself or anyone else; nothing here needs
            them;
          </li>
          <li>
            save files or screenshots containing your account name or email.
          </li>
        </ul>
      </LegalSection>

      {LEGAL_ENTITY === "" ? null : (
        <LegalSection heading="Who you are writing to">
          <p>{LEGAL_ENTITY}.</p>
        </LegalSection>
      )}

      <LegalFooterNav current={PATH} />

      <JsonLd data={breadcrumbJsonLd([{ name: TITLE, path: PATH }])} />
    </Container>
  );
}
