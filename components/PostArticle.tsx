import Link from "next/link";

import { ExploreLinks } from "@/components/ExploreLinks";
import { Faq } from "@/components/Faq";
import { PostBody, PostContents } from "@/components/PostBody";
import { PostList } from "@/components/PostList";
import { KIND_COPY } from "@/lib/post-pages";
import {
  calendarDate,
  morePosts,
  POST_BASE,
  readingMinutes,
} from "@/lib/posts";
import type { Post } from "@/lib/posts";
import { formatDate } from "@/lib/seo";
import { siteConfig } from "@/lib/site-config";

/**
 * One guide or news post, top to bottom: the answer first, then how sure we
 * are, then the detail, the questions, the sources and where to go next.
 *
 * The honesty line is not optional and not per-post. Nobody writing this site
 * has played the game, and the content guidelines say so on every page that
 * gives instructions (§7). A guide says where its steps come from; a news post
 * says it only reports what at least two outlets agree on.
 */
export function PostArticle({ post }: { post: Post }) {
  const published = calendarDate(post.datePublished);
  const modified = calendarDate(post.dateModified);
  const more = morePosts(post);

  return (
    <article>
      <nav className="pt-6 text-xs text-muted">
        <Link href={POST_BASE[post.kind]} className="hover:text-ink">
          {KIND_COPY[post.kind].name}
        </Link>
      </nav>

      <h1 className="mt-2 text-page-title">{post.h1 ?? post.title}</h1>

      <p className="mt-3 text-xs text-muted">
        {siteConfig.brand} · Publicado el{" "}
        <time dateTime={post.datePublished}>{formatDate(published)}</time>
        {modified !== published ? (
          <>
            {" "}
            · Actualizado el{" "}
            <time dateTime={post.dateModified}>{formatDate(modified)}</time>
          </>
        ) : null}
        {` · ${readingMinutes(post.words)} min de lectura`}
      </p>

      <p className="mt-6 text-lg leading-relaxed text-ink">{post.summary}</p>

      <p className="mt-4 text-sm text-muted">
        {post.kind === "guia"
          ? `No lo hemos probado nosotros en el juego. Esta guía reúne lo que publican ${post.sources.length} webs, enlazadas al final, y dice dónde no coinciden.`
          : `Solo contamos lo que publican al menos dos de las ${post.sources.length} fuentes enlazadas al final. Lo que publica una sola lo decimos con su nombre.`}
      </p>

      <PostContents blocks={post.blocks} />

      <PostBody blocks={post.blocks} />

      <Faq
        path={post.path}
        entries={post.faq}
        heading="Preguntas frecuentes"
      />

      <section className="mt-10">
        <h2 className="text-section">Fuentes</h2>
        <ul className="prose-links mt-4 space-y-2 text-sm">
          {post.sources.map((source) => (
            <li key={source.url}>
              <strong className="text-ink">{source.publisher}</strong>
              {": "}
              <a
                href={source.url}
                target="_blank"
                rel="nofollow noopener noreferrer"
              >
                {source.title}
              </a>
              {` (${formatDate(source.date)})`}
            </li>
          ))}
        </ul>
      </section>

      <ExploreLinks heading="Sigue en el sitio" links={post.related} />

      {more.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-section">Más guías y noticias</h2>
          <PostList posts={more} showKind />
        </section>
      ) : null}
    </article>
  );
}
