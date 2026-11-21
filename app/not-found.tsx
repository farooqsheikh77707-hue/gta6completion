import Link from "next/link";
import type { Metadata } from "next";

/**
 * No canonical link here on purpose: a 404 should not nominate itself, or any
 * other page, as the canonical version of a URL that does not exist. `follow`
 * stays on so the links out are still crawled.
 */
export const metadata: Metadata = {
  title: "Page not found",
  description:
    "That page is not here. The category may have been renamed, or it may not be published yet. Your saved progress is untouched.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-bold">That page isn&rsquo;t here</h1>
      <p className="mt-2 text-sm text-muted">
        The category may have been renamed, or it isn&rsquo;t published yet.
        Your saved progress is untouched.
      </p>

      <nav aria-label="Where to go instead" className="mt-5">
        <ul className="flex flex-wrap justify-center gap-2 text-sm">
          {[
            { href: "/", label: "Overview" },
            { href: "/search", label: "Search" },
            {
              href: "/gta-6-100-percent-completion",
              label: "100% requirements",
            },
          ].map((entry) => (
            <li key={entry.href}>
              <Link
                href={entry.href}
                className="row-tap inline-flex items-center rounded border border-line bg-surface px-4 font-medium transition-colors hover:border-accent/50 hover:text-accent"
              >
                {entry.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
