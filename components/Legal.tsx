import Link from "next/link";

import { LEGAL_PAGES } from "@/lib/legal";
import { formatDate } from "@/lib/seo";
import { CONTACT_EMAIL, LEGAL_UPDATED } from "@/lib/site-config";

/**
 * Shared furniture for the legal pages.
 *
 * One date, one contact route, one way of saying "we have not set this up
 * yet". Four pages repeating the same facts in four slightly different forms
 * is how a privacy policy ends up contradicting a cookie policy, and a reader
 * who spots that stops believing either.
 */

export function LegalHeader({
  title,
  summary,
}: {
  title: string;
  summary: string;
}) {
  return (
    <>
      <h1 className="pt-6 text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted">{summary}</p>
      <p className="mt-3 text-xs text-muted">
        Last updated {formatDate(LEGAL_UPDATED)}.
      </p>
    </>
  );
}

export function LegalSection({
  heading,
  children,
}: {
  heading: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-7 text-sm">
      <h2 className="text-base font-semibold text-ink">{heading}</h2>
      <div className="mt-2 space-y-2 text-muted">{children}</div>
    </section>
  );
}

/** An outbound link to a policy or opt-out page we are telling people about. */
export function Out({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      rel="nofollow noopener"
      target="_blank"
      className="text-accent hover:underline"
    >
      {children}
    </a>
  );
}

/**
 * How to get in touch, rendered the same way everywhere.
 *
 * Says plainly when no address is configured rather than printing a mailto
 * that goes nowhere. AdSense review wants a contact route; a dead one fails
 * the same review and annoys readers besides.
 */
export function ContactLine() {
  if (CONTACT_EMAIL === "") {
    return (
      <p>
        There is no published email address yet. Until there is, the quickest
        route is the &ldquo;Something wrong?&rdquo; form at the bottom of any
        requirement, mission, collectible, card, vehicle or trophy page. It
        builds a tidy report of what you think is wrong, which you can copy and
        send wherever you like.
      </p>
    );
  }

  return (
    <p>
      Email{" "}
      <a
        href={`mailto:${CONTACT_EMAIL}`}
        className="text-accent hover:underline"
      >
        {CONTACT_EMAIL}
      </a>
      . For a correction to one page, the &ldquo;Something wrong?&rdquo; form
      at the bottom of that page is faster. It gathers the page, the item and
      the content version for you.
    </p>
  );
}

export function LegalFooterNav({ current }: { current: string }) {
  const pages = LEGAL_PAGES.filter((page) => page.path !== current);

  return (
    <nav className="mt-10 border-t border-line pt-5 text-sm">
      <p className="text-xs text-muted/70 uppercase tracking-wide">
        Also here
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {pages.map((page) => (
          <li key={page.path}>
            <Link
              href={page.path}
              className="text-accent hover:underline"
            >
              {page.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
