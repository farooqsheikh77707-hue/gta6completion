import "server-only";

import type { Metadata } from "next";

import { PATHS } from "@/lib/paths";
import { getPosts } from "@/lib/posts";
import type { Post, PostKind } from "@/lib/posts";
import { buildPageMetadata } from "@/lib/seo";
import { absoluteUrl, siteConfig } from "@/lib/site-config";
import type { BreadcrumbTrail } from "@/lib/structured-data";
import { articleNode, itemListNode, listId } from "@/lib/structured-data";

/**
 * What the four post routes share: their titles, their breadcrumbs and their
 * structured data. The routes themselves stay thin so the page tests can read
 * each one's container and JSON-LD call in its own file.
 */

export const KIND_COPY: Readonly<
  Record<
    PostKind,
    {
      /** The index page's <h1> and breadcrumb name. */
      name: string;
      title: string;
      description: string;
      intro: string;
      empty: string;
    }
  >
> = {
  guia: {
    name: "Guías de GTA 6",
    title: "Guías de GTA 6: trucos, dinero y cómo hacer cada cosa",
    description:
      "Guías de GTA 6 en español: trucos y cómo activarlos, cómo ganar dinero rápido y más. Cada guía cita sus fuentes y marca dónde no coinciden.",
    intro:
      "Guías paso a paso para GTA 6, en español. Cada una reúne lo que publican varias webs, dice de dónde sale cada dato y avisa cuando no coinciden.",
    empty: "Todavía no hay guías publicadas.",
  },
  noticia: {
    name: "Noticias de GTA 6",
    title: "Noticias de GTA 6: lo último, con fuentes",
    description:
      "Noticias de GTA 6 en español. Solo contamos lo que publican al menos dos medios fiables, y enlazamos a cada uno para que puedas comprobarlo.",
    intro:
      "Lo último de GTA 6. Solo contamos lo que publican al menos dos medios fiables, y enlazamos a cada uno para que puedas comprobarlo tú.",
    empty: "Todavía no hay noticias publicadas.",
  },
};

const KIND_PATH: Readonly<Record<PostKind, string>> = {
  guia: PATHS.guides,
  noticia: PATHS.news,
};

export function indexTrail(kind: PostKind): BreadcrumbTrail {
  return [
    { name: "Inicio", path: PATHS.home },
    { name: KIND_COPY[kind].name, path: KIND_PATH[kind] },
  ];
}

export function postTrail(post: Post): BreadcrumbTrail {
  return [...indexTrail(post.kind), { name: post.title, path: post.path }];
}

export function indexMetadata(kind: PostKind): Metadata {
  return buildPageMetadata({
    title: KIND_COPY[kind].title,
    description: KIND_COPY[kind].description,
    path: KIND_PATH[kind],
    // An index with nothing in it is a thin page; it is listed in the
    // sitemap on the same rule, so the two cannot disagree.
    indexable: getPosts(kind).length > 0,
  });
}

export function postMetadata(post: Post): Metadata {
  const base = buildPageMetadata({
    title: post.title,
    description: post.description,
    path: post.path,
    indexable: true,
  });

  /*
   * Rebuilt rather than spread: a post is an `article` to Open Graph, with
   * its own dates, and Next types each `type` as a separate shape.
   */
  return {
    ...base,
    openGraph: {
      type: "article",
      title: post.title,
      description: base.description ?? post.description,
      url: absoluteUrl(post.path),
      siteName: siteConfig.brand,
      publishedTime: post.datePublished,
      modifiedTime: post.dateModified,
      images: base.openGraph?.images,
    },
  };
}

export function indexList(kind: PostKind): Record<string, unknown> | null {
  const posts = getPosts(kind);
  if (posts.length === 0) return null;

  return itemListNode(
    listId(KIND_PATH[kind]),
    KIND_COPY[kind].name,
    posts.map((post) => ({ name: post.title, url: post.path })),
  );
}

export function postArticle(post: Post): Record<string, unknown> {
  return articleNode({
    path: post.path,
    type: post.kind === "noticia" ? "NewsArticle" : "Article",
    headline: post.title,
    description: post.description,
    datePublished: post.datePublished,
    dateModified: post.dateModified,
    wordCount: post.words,
    citations: post.sources.map((source) => ({
      name: `${source.publisher}: ${source.title}`,
      url: source.url,
    })),
  });
}
