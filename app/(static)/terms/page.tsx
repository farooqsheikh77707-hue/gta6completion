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
import {
  ADS_ENABLED,
  LEGAL_ENTITY,
  LEGAL_JURISDICTION,
  siteConfig,
} from "@/lib/site-config";

const TITLE = "Terms of Use";
const DESCRIPTION =
  "The rules for using this GTA 6 completion tracker: what you may copy, what the site promises about its data, and what it does not.";
const PATH = "/terms";

export const metadata: Metadata = buildPageMetadata({
  title: `${TITLE} – ${siteConfig.brand}`,
  description: DESCRIPTION,
  path: PATH,
  indexable: true,
});

/**
 * Terms of use.
 *
 * Short on purpose. There is no account to suspend, no payment to dispute and
 * no content for a visitor to upload, so most of a standard terms page would be
 * describing machinery this site does not have. What is left is the part that
 * actually matters to a reader: how reliable the data is, what they may do with
 * it, and whose trade marks they are looking at.
 *
 * LEGAL_JURISDICTION is unset by default and the page says so rather than
 * naming a country. Claiming the wrong governing law is worse than admitting
 * the detail is unsettled — a reader can work around honest incompleteness, but
 * a false clause misleads them about their own rights.
 */
export default function TermsPage() {
  return (
    <Container>
      <LegalHeader
        title="Terms of use"
        summary="Short, and in plain words. Using the site means you are happy with what follows."
      />

      <LegalSection heading="What this site is">
        <p>
          {siteConfig.brand} is a free, unofficial reference and checklist for
          Grand Theft Auto VI. It is a fan project.{" "}
          {siteConfig.disclaimer}
        </p>
        <p>
          There is no account to create, nothing to buy, and no subscription.
          You can use it, close it, and never think about it again.
        </p>
      </LegalSection>

      <LegalSection heading="How accurate the data is">
        <p>
          This matters more here than any other clause, so it is not buried.
        </p>
        <p>
          Nothing on this site is official. Every item is compiled from
          published guides, in-game menus and community reporting, and each one
          carries a label saying how well supported it is — how many independent
          sources agree, or whether they conflict. Where a number is not known,
          the site says it is not known rather than guessing.
        </p>
        <p>
          So: the data is offered as our best current reading of the evidence,
          not as fact. It can be wrong, it can be out of date after a patch, and
          a figure labelled as resting on one source may well change.{" "}
          <Link
            href="/how-it-works"
            className="text-accent hover:underline"
          >
            How this tracker works
          </Link>{" "}
          explains the labels in full, and the{" "}
          <Link href="/changelog" className="text-accent hover:underline">
            changelog
          </Link>{" "}
          records every change.
        </p>
        <p>
          Use it to plan your playthrough. Do not use it as the deciding word on
          anything that matters outside a game.
        </p>
      </LegalSection>

      <LegalSection heading="Your progress is yours, and only yours to keep">
        <p>
          Your checklist is saved by your own browser, not by us. That has one
          consequence you should know before you invest forty hours in it:{" "}
          <strong>
            if you clear your browser data, change device or use a private
            window, it is gone, and we have no copy to restore.
          </strong>
        </p>
        <p>
          Export a backup now and then. The tracker will remind you. We cannot
          recover progress for you, because we never had it.
        </p>
      </LegalSection>

      <LegalSection heading="What you may do with the content">
        <p>
          The writing, the checklists and the way the data is organised here are
          ours. You are welcome to:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>use any of it for your own playthrough, obviously;</li>
          <li>
            quote a short passage or a figure, if you credit {siteConfig.brand}{" "}
            and link to the page you took it from;
          </li>
          <li>
            share a link, post a share link, or put the overlay on a stream.
          </li>
        </ul>
        <p>Please do not:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            copy whole pages, tables or the database wholesale onto another
            site;
          </li>
          <li>
            scrape the site at a rate that costs us money, or run automated
            bulk requests;
          </li>
          <li>
            present our data as your own research, or strip the source labels
            off it — those labels are the honest part, and removing them makes
            the data a lie.
          </li>
        </ul>
        <p>
          If you want to do something that is not on either list, ask. The
          answer is usually yes.
        </p>
      </LegalSection>

      <LegalSection heading="Trade marks">
        <p>
          Grand Theft Auto, GTA, Rockstar Games and all related names, logos and
          art are the property of their owners. They are used here only to
          describe the game this site is about, which is what trade mark law
          calls nominative use. No Rockstar logo or official artwork appears on
          this site, and nothing here is licensed, approved or endorsed by
          Rockstar Games or Take-Two Interactive.
        </p>
        <p>
          If you represent a rights holder and want something changed, get in
          touch and it will be dealt with properly, not argued about.
        </p>
      </LegalSection>

      <LegalSection heading="Reports you send us">
        <p>
          If you send a correction through the form on a page, you are
          confirming that you may share what you send, and you are giving us
          permission to use it to improve the site. Send only what you saw in
          game. Do not send leaked, datamined or otherwise unreleased material;
          it will not be published.
        </p>
        <p>
          Reports are read by a person. Only a reviewer who has checked
          something in game can mark it as checked, so a report is the start of
          a change here, not the change itself.
        </p>
      </LegalSection>

      <LegalSection heading="Links and other sites">
        <p>
          Every source is <strong>named</strong> on the page that uses it, with
          the date it was published and the date we checked it. Those names are
          not links. You can still check our working — search the name and the
          claim — but this site does not send you to another one.
        </p>
        <p>
          The few outbound links that remain are there because something
          requires them: the photographs and map data are used under a Creative
          Commons licence that asks for credit, embedded videos belong to the
          people who made them, and the privacy and cookie pages link to
          Google&rsquo;s own policies and opt-outs. We do not control any of
          those sites and are not responsible for what they say or do.
        </p>
        {ADS_ENABLED ? (
          <p>
            Ads are chosen and served by Google, not by us. We do not endorse
            what they advertise, and a complaint about an ad is one for Google.
          </p>
        ) : null}
      </LegalSection>

      <LegalSection heading="No warranty, and limits on liability">
        <p>
          The site is provided as it is, free of charge, with no warranty of any
          kind. We do not promise it will be available, correct, complete or
          free of errors.
        </p>
        <p>
          To the extent the law allows, we are not liable for any loss arising
          from using the site — including lost progress, time spent chasing an
          item that turned out to be wrong, or anything a linked site does.
          Nothing in these terms removes a right you have that cannot legally be
          removed, and in some countries that includes rights you keep whatever
          this page says.
        </p>
      </LegalSection>

      <LegalSection heading="Changes, and ending use">
        <p>
          These terms can change; the date at the top changes with them.
          Features can be added, altered or withdrawn, and the site could stop
          being published altogether. If any of that bothers you, keep an
          exported backup — that file is yours and keeps working without us.
        </p>
        <p>You can stop using the site at any time. That is the whole exit.</p>
      </LegalSection>

      <LegalSection heading="Governing law">
        {LEGAL_JURISDICTION === "" ? (
          <p>
            The governing law is not stated here yet, because naming the wrong
            one would be worse than naming none. It will appear here once
            settled. Until then, nothing in this section limits whatever rights
            the law where you live gives you.
          </p>
        ) : (
          <p>
            These terms are governed by the law of {LEGAL_JURISDICTION}. This
            does not take away any right you have under the law of the country
            you live in.
          </p>
        )}
        {LEGAL_ENTITY === "" ? null : (
          <p>The site is operated by {LEGAL_ENTITY}.</p>
        )}
      </LegalSection>

      <LegalSection heading="Contact">
        <ContactLine />
      </LegalSection>

      <LegalFooterNav current={PATH} />

      <JsonLd data={breadcrumbJsonLd([{ name: TITLE, path: PATH }])} />
    </Container>
  );
}
