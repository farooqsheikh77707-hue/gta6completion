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
import {
  ADS_ENABLED,
  ANALYTICS_ENABLED,
  LEGAL_ENTITY,
  siteConfig,
} from "@/lib/site-config";
import { submissionDestination } from "@/lib/submission";

const TITLE = "Privacy Policy";
const DESCRIPTION =
  "What this GTA 6 completion tracker stores, what it does not, how advertising and cookies work, and how to opt out. Your checklist stays in your own browser.";
const PATH = "/privacy";

export const metadata: Metadata = buildPageMetadata({
  title: `${TITLE} – ${siteConfig.brand}`,
  description: DESCRIPTION,
  path: PATH,
  indexable: true,
});

/**
 * The privacy policy.
 *
 * Two rules shaped this page.
 *
 * First, it describes this site, not a generic site. The tracker keeps
 * progress in the browser, there is no account, no server-side profile and no
 * login, and the only third-party script the layout can inject is cookieless
 * analytics. Saying "we may collect your name and address" when no form on the
 * site asks for either is the kind of boilerplate that makes a reader stop
 * believing the parts that matter.
 *
 * Second, Google's AdSense policies require the advertising and cookie
 * disclosures to be published *before* ads run, so they are here now. The
 * tense follows ADS_ENABLED: what Google will do once ads are switched on, or
 * what it is doing today. A policy written in the present tense while no ad has
 * ever loaded is a false statement on a page whose only job is to be true.
 */
export default function PrivacyPage() {
  // The page speaks as "we" throughout and names the legal operator once, in
  // "Who runs this site". Splicing a company name into every sentence either
  // breaks the grammar or needs a singular/plural branch at each use, and
  // neither is worth it for a page that has to read easily.
  const submissions = submissionDestination();

  return (
    <Container>
      <LegalHeader
        title="Privacy policy"
        summary="What this site stores, what it does not, and the choices you have. Written to be read, not to be skipped."
      />

      <LegalSection heading="The short version">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Your checklist lives in your own browser. It is never sent to us.
          </li>
          <li>There is no account, no password and no login.</li>
          <li>We never ask for your name, your email or your age.</li>
          <li>
            {ADS_ENABLED
              ? "Ads on this site are served by Google, which uses cookies. You can turn off personalised ads."
              : "No ads run here yet. When they do they will come from Google, which uses cookies, and you will be able to turn off personalised ads."}
          </li>
          <li>
            {ANALYTICS_ENABLED
              ? "Visits are counted with a cookieless tool that cannot identify you."
              : "No analytics or measurement script is loaded at the moment."}
          </li>
        </ul>
        <p>
          The rest of this page explains each of those in full. If anything
          here is unclear, ask — see <strong>Contact</strong> at the bottom.
        </p>
      </LegalSection>

      <LegalSection heading="Who runs this site">
        {LEGAL_ENTITY === "" ? (
          <p>
            {siteConfig.brand} is an independent, unofficial fan project run by
            one person. The legal operator name is not published yet. It will
            appear here once it is settled.
          </p>
        ) : (
          <p>
            {siteConfig.brand} is an independent, unofficial fan project
            operated by {LEGAL_ENTITY}.
          </p>
        )}
        <p>{siteConfig.disclaimer}</p>
      </LegalSection>

      <LegalSection heading="Your checklist stays in your browser">
        <p>
          When you tick an item, the tracker saves it on your own device using
          two standard browser features: IndexedDB and local storage. Nothing
          about your progress travels to a server. There is no copy of it for us
          to read, to lose, or to hand to anyone else.
        </p>
        <p>What is kept on your device:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>which items you have ticked, and your own counter values;</li>
          <li>
            the names you give your playthroughs, if you create more than one;
          </li>
          <li>
            your settings — spoiler protection, hiding finished items, and
            whether you prefer the light or dark theme;
          </li>
          <li>a recent backup copy, so a bad import can be undone.</li>
        </ul>
        <p>
          Clearing your browser&rsquo;s site data deletes all of it. You can
          also export it to a file at any time, and import that file on another
          device. The export is a plain file that you control; it is not
          uploaded.
        </p>
      </LegalSection>

      <LegalSection heading="Share links">
        <p>
          A share link packs your progress into the web address itself. The
          progress is in the link, not in a database here. Anyone who has the
          link can see that snapshot of your checklist, so treat a share link
          like a photo of your progress: fine to post, impossible to unpost
          once it is out.
        </p>
        <p>
          A share link holds ticks and counts. It does not hold your settings or
          your playthrough names.
        </p>
      </LegalSection>

      <LegalSection heading="The report form">
        <p>
          Most database pages have a &ldquo;Something wrong?&rdquo; form for
          corrections. It does not submit anything on its own.{" "}
          {submissions === null
            ? "No destination is set up, so the form builds the report and copies it for you to send however you like. Pressing the button sends nothing to us."
            : "It opens a prefilled public report that you choose to send. Because that report is public, do not put anything in it you would not want published."}
        </p>
        <p>
          Whatever you type into that form is up to you. Please do not include
          personal details — we do not need them to fix a page.
        </p>
      </LegalSection>

      <LegalSection heading="Measuring visits">
        {ANALYTICS_ENABLED ? (
          <>
            <p>
              Visits are counted with Plausible Analytics, a cookieless tool.
              It sets no cookies, stores no identifier on your device and does
              not follow you across other sites. It cannot be used to work out
              who you are.
            </p>
            <p>
              It records the page, the referring site, your country, and a
              rough device type. It also records a handful of plain actions,
              such as &ldquo;an item was ticked&rdquo; or &ldquo;a share link
              was made&rdquo;, with numbers only. The text you type into search
              and the names of your playthroughs are never sent.
            </p>
            <p>
              Plausible&rsquo;s own policy is here:{" "}
              <Out href="https://plausible.io/privacy">
                plausible.io/privacy
              </Out>
              .
            </p>
          </>
        ) : (
          <p>
            No analytics or measurement script is loaded on this site right now.
            If one is added it will be a cookieless tool that cannot identify
            you, and this section will be updated before it goes live.
          </p>
        )}
      </LegalSection>

      <LegalSection heading="Advertising and cookies">
        <p>
          {ADS_ENABLED
            ? "This site shows ads served by Google, using Google AdSense."
            : "This site does not show ads yet. When it does, they will be served by Google, using Google AdSense. These disclosures are published in advance so nothing changes about them on the day ads switch on."}
        </p>
        <p>The disclosures Google requires, in plain words:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Third-party vendors, including Google, use cookies to serve ads
            based on your earlier visits to this site or other sites.
          </li>
          <li>
            Google&rsquo;s use of advertising cookies lets it and its partners
            serve ads to you based on your visits to this site and elsewhere on
            the internet.
          </li>
          <li>
            You can opt out of personalised advertising in{" "}
            <Out href="https://www.google.com/settings/ads">
              Google&rsquo;s Ads Settings
            </Out>
            .
          </li>
          <li>
            You can also opt out of a third-party vendor&rsquo;s use of cookies
            for personalised advertising at{" "}
            <Out href="https://www.aboutads.info/choices/">
              aboutads.info/choices
            </Out>{" "}
            or, in Europe, at{" "}
            <Out href="https://www.youronlinechoices.eu/">
              youronlinechoices.eu
            </Out>
            .
          </li>
          <li>
            If you have not opted out of third-party cookies, you may still see
            ads. They will just be less relevant to you.
          </li>
        </ul>
        <p>
          How Google handles data from sites that use its services is explained
          here:{" "}
          <Out href="https://policies.google.com/technologies/partner-sites">
            How Google uses information from sites or apps that use our
            services
          </Out>
          . Google&rsquo;s own privacy policy is at{" "}
          <Out href="https://policies.google.com/privacy">
            policies.google.com/privacy
          </Out>
          .
        </p>
        <p>
          The{" "}
          <Link href="/cookies" className="text-accent hover:underline">
            cookie policy
          </Link>{" "}
          lists every cookie and storage key this site can set.
        </p>
      </LegalSection>

      <LegalSection heading="If you are in Europe or the UK">
        <p>
          Where the law requires it, a consent notice is shown before any
          advertising or personalisation cookie is set, as Google&rsquo;s EU
          user consent policy requires. You can accept, refuse, or change your
          mind later. Refusing does not block the tracker: every feature on this
          site works without advertising cookies, because your progress is
          stored by your own browser.
        </p>
        <p>
          The legal basis for the small amount of data involved is consent for
          advertising and personalisation, and legitimate interest for keeping
          the site running and secure. You have the right to ask what is held
          about you, to have it corrected or deleted, and to complain to your
          data protection authority. In practice we hold no account, profile or
          progress data about you at all, so for most requests the honest
          answer is that there is nothing to produce. Where an
          advertising partner holds data, their own policy and controls apply,
          and the opt-out links above are the fastest route.
        </p>
      </LegalSection>

      <LegalSection heading="If you are in California">
        <p>
          We do not sell or share personal information, and there is no
          personal information collected here to sell. Under the CCPA and CPRA
          you may ask what is collected, ask for
          it to be deleted, and opt out of sale or sharing. Because advertising
          cookies can count as &ldquo;sharing&rdquo; in California,{" "}
          {ADS_ENABLED
            ? "the opt-out links above are the way to exercise that choice here."
            : "the opt-out links above will be the way to exercise that choice once ads run."}{" "}
          You will never be treated differently for making any of these
          requests.
        </p>
      </LegalSection>

      <LegalSection heading="Children">
        <p>
          This site is not aimed at children, and nothing here is designed to
          appeal to them. The game it covers is rated M for Mature by the ESRB
          and 18 by PEGI, so the audience is adults.
        </p>
        <p>
          We do not knowingly collect anything from a child under 13. There is
          no sign-up and no form that asks for personal details, so there is
          very little to collect. If you
          believe a child has sent personal information through the report form,
          get in touch and it will be deleted.
        </p>
      </LegalSection>

      <LegalSection heading="Hosting and server logs">
        <p>
          The site is hosted on Vercel. Like every web host, its servers record
          technical request data — IP address, time, page requested, browser
          and referring page — to deliver pages and to stop abuse. These logs
          are Vercel&rsquo;s, kept for a short period, and are not used to build
          any profile of you. Vercel&rsquo;s policy:{" "}
          <Out href="https://vercel.com/legal/privacy-policy">
            vercel.com/legal/privacy-policy
          </Out>
          .
        </p>
        <p>
          Headline fonts are served from this site rather than from Google
          Fonts, and so are the map tiles.{" "}
          {ADS_ENABLED || ANALYTICS_ENABLED
            ? "Apart from the scripts described above, loading a page here calls out to nobody else."
            : "Right now, loading a page here calls out to nobody else at all."}
        </p>
      </LegalSection>

      <LegalSection heading="How long things are kept">
        <p>
          Your progress stays in your browser until you delete it, and you can
          delete it at any time from the tracker or by clearing your site data.
          Server logs are held by the host for a short period. Any correction
          report you choose to send is kept only while the fix is being worked
          on. Advertising and analytics partners keep data for the periods set
          out in their own policies, linked above.
        </p>
      </LegalSection>

      <LegalSection heading="Links to other sites">
        <p>
          Sources are named on the page, not linked, so reading this site does
          not hand your visit to anyone else. The outbound links that remain
          are the ones something requires: credit for photographs and map data
          used under a Creative Commons licence, embedded videos, and the
          policy and opt-out pages listed above.
        </p>
        <p>
          Those sites have their own privacy policies and their own cookies,
          and we are not responsible for either. An embedded video is the one
          to know about: it does not load until you press play, and when you do,
          the video host will see that request.
        </p>
      </LegalSection>

      <LegalSection heading="Changes to this policy">
        <p>
          When this policy changes, the date at the top changes with it. A
          change that affects what is collected or who it is shared with will be
          made here before it takes effect, not after.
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
