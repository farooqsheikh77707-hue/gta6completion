import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Page not found",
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
      <Link
        href="/"
        className="row-tap mt-5 inline-flex items-center rounded border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-accent/50 hover:text-accent"
      >
        Back to the tracker
      </Link>
    </div>
  );
}
