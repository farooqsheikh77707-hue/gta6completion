import Link from "next/link";

import { calendarDate, readingMinutes } from "@/lib/posts";
import type { Post } from "@/lib/posts";
import { formatDate } from "@/lib/seo";

/**
 * Posts as cards: the kind, the date, the title, the one-paragraph summary.
 *
 * The summary is the post's own first answer, so a reader can often stop
 * here. That is the point: a list that makes you open every post to find out
 * what it says is a list that wastes the visit.
 */
export function PostList({
  posts,
  showKind = false,
}: {
  posts: readonly Post[];
  /** On the home page and under a post, where guides and news are mixed. */
  showKind?: boolean;
}) {
  if (posts.length === 0) return null;

  return (
    <ul className="mt-4 grid gap-4 sm:grid-cols-2">
      {posts.map((post) => (
        <li key={post.path}>
          <Link
            href={post.path}
            className="neon-card group flex h-full flex-col rounded-card p-4"
          >
            <span className="text-xs uppercase tracking-wide text-muted">
              {showKind ? (post.kind === "guia" ? "Guía · " : "Noticia · ") : ""}
              <time dateTime={post.datePublished}>
                {formatDate(calendarDate(post.datePublished))}
              </time>
              {` · ${readingMinutes(post.words)} min`}
            </span>
            <span className="mt-2 font-semibold text-ink group-hover:text-accent">
              {post.title}
            </span>
            <span className="mt-1 text-sm text-muted">{post.summary}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
