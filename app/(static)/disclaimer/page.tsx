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
import { agreementBlurb, agreementLabel } from "@/lib/agreement";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { ADS_ENABLED, siteConfig } from "@/lib/site-config";
import type { SourceAgreement } from "@/lib/types";

/** Best supported first here, which is the opposite of the sort order used in
 *  a list of items to doubt. This is an explanation, not a worklist. */
const AGREEMENT_ORDER: readonly SourceAgreement[] = [
  "three-plus",
  "two",
  "one",
  "conflict",
];

const TITLE = "Disclaimer";
const DESCRIPTION =
  "This GTA 6 tracker is unofficial and not endorsed by Rockstar Games. How reliable its data is, how spoilers are handled, and where its figures come from.";
const PATH = "/disclaimer";

export const metadata: Metadata = buildPageMetadata({
  title: `${TITLE} – ${siteConfig.brand}`,
  description: DESCRIPTION,
  path: PATH,
  indexable: true,
});

/**
 * The disclaimer.
 *
 * Mostly about one thing: this site publishes claims it cannot prove, and it
 * says so on every item. Making that explicit on its own page is not legal
 * cover, it is the product — a tracker that pretends to certainty is less
 * useful than one that tells you which figures to doubt.
 *
 * It overlaps with /terms by design. A reader who lands here from a footer
 * link should not have to read the terms to find out whether a number can be
 * trusted.
 */
export default function DisclaimerPage() {
  return (
    <Container>
      <LegalHeader
        title="Disclaimer"
        summary="What this site is, what it is not, and how much weight to put on any number you read here."
      />

      <LegalSection heading="Not official, and not connected to Rockstar">
        <p>
          {siteConfig.brand} is a fan-made project. {siteConfig.disclaimer}
        </p>
        <p>
          Grand Theft Auto, GTA, Rockstar Games and Take-Two Interactive are
          trade marks of their owners, used here only to say which game this
          site is about. No official logo or artwork is used. Nothing here is
          approved, reviewed or licensed by anyone at Rockstar.
        </p>
      </LegalSection>

      <LegalSection heading="Nothing here has been confirmed by Rockstar">
        <p>
          There is no official list of what counts towards 100% completion in
          GTA 6, so every list on this site is assembled from other people&rsquo;s
          published work and from checking in game.
        </p>
        <p>
          That is why each item carries a label saying how well supported it is.
          The labels mean what they say:
        </p>
        {/* Read from lib/agreement.ts rather than retyped, so the wording on
            this page is the same wording as the badge on every item. A
            paraphrase here would quietly become a second vocabulary. */}
        <ul className="list-disc space-y-1.5 pl-5">
          {AGREEMENT_ORDER.map((agreement) => (
            <li key={agreement}>
              <strong>{agreementLabel(agreement)}</strong> —{" "}
              {agreementBlurb(agreement)}
            </li>
          ))}
        </ul>
        <p>
          We never use the word &ldquo;confirmed&rdquo; for a count of agreeing
          sources, because agreement is not proof. Several guides repeating each
          other is one claim, not three.{" "}
          <Link href="/how-it-works" className="text-accent hover:underline">
            How this tracker works
          </Link>{" "}
          sets out the whole method.
        </p>
      </LegalSection>

      <LegalSection heading="Numbers we did not work out ourselves">
        <p>
          Where another site publishes a figure — how long something takes, how
          hard it is — we name that site, say what the figure is based on, and
          say what is weak about it. We do not publish a figure of our own
          unless we can show how we got it, and we do not restate a claim from a
          page we have not read.
        </p>
        <p>
          Blank is a real answer here. An empty field means nobody has a good
          enough source yet, not that we forgot.
        </p>
      </LegalSection>

      <LegalSection heading="Spoilers">
        <p>
          Spoiler protection is <strong>on by default</strong>. Mission names,
          story beats and late-game items stay hidden until you turn it off
          yourself.
        </p>
        <p>
          Once you turn it off, you will see story content. That is the point of
          the switch, and it is the one thing on this site you cannot undo — so
          flip it knowing what it does.
        </p>
      </LegalSection>

      <LegalSection heading="No leaks, no datamining">
        <p>
          Nothing on this site comes from leaked builds, datamined files or
          unreleased material, and reports containing any of it are not
          published. Everything here comes from the released game, from
          published guides, or from official announcements.
        </p>
      </LegalSection>

      <LegalSection heading="Patches move the target">
        <p>
          Rockstar updates its games. A requirement, a count or a location that
          was right at launch can change, and so can whether something is
          missable. The{" "}
          <Link href="/changelog" className="text-accent hover:underline">
            changelog
          </Link>{" "}
          records what changed and when. If the game and this site disagree, the
          game is right — and please tell us.
        </p>
      </LegalSection>

      <LegalSection heading="Sources, links out, and ads">
        <p>
          Every guide we used is named on the page that uses it, with the date
          it was published and the date we checked it. Those names are not
          links. You can still check any claim — search the name and the claim
          — and naming the source is what makes a label like &ldquo;2 guides
          agree&rdquo; mean anything.
        </p>
        <p>
          The outbound links still here exist because something requires them:
          photographs and map data used under a Creative Commons licence that
          asks for credit, embedded videos that belong to the people who made
          them, and the policy and opt-out links on the privacy and cookie
          pages. We do not control those sites, cannot vouch for them, and are
          not responsible for their content or their privacy practices.
        </p>
        <p>
          {ADS_ENABLED
            ? "Ads on this site are chosen and served by Google. We do not pick them, do not endorse them, and earn nothing from what they claim."
            : "No ads run on this site yet. When they do, they will be chosen and served by Google rather than by us: we will not pick them and will not endorse them."}{" "}
          Nothing on this site is a paid placement, and no source is cited
          because somebody paid for it.
        </p>
      </LegalSection>

      <LegalSection heading="Not advice">
        <p>
          This is a guide to a video game. It is not professional advice of any
          kind, and no part of it should be relied on for a decision outside the
          game.
        </p>
      </LegalSection>

      <LegalSection heading="Found something wrong?">
        <p>
          Then it is wrong, and we would rather know. Most pages have a
          &ldquo;Something wrong?&rdquo; form at the bottom that builds a tidy
          report for you. Corrections are the main way this site gets better.
        </p>
        <ContactLine />
      </LegalSection>

      <LegalFooterNav current={PATH} />

      <JsonLd data={breadcrumbJsonLd([{ name: TITLE, path: PATH }])} />
    </Container>
  );
}
