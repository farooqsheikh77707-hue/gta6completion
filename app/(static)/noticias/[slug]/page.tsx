import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container } from "@/components/Container";
import { JsonLd } from "@/components/JsonLd";
import { PostArticle } from "@/components/PostArticle";
import { postArticle, postMetadata, postTrail } from "@/lib/post-pages";
import { findPost, getPosts } from "@/lib/posts";
import { pageGraphJsonLd } from "@/lib/structured-data";

const KIND = "noticia" as const;

type RouteParams = { slug: string };

export function generateStaticParams(): RouteParams[] {
  return getPosts(KIND).map((post) => ({ slug: post.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = findPost(KIND, slug);

  if (!post) return { title: "No encontrado", robots: { index: false } };

  return postMetadata(post);
}

export default async function NewsPostPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { slug } = await params;
  const post = findPost(KIND, slug);

  if (!post) notFound();

  return (
    <Container>
      <PostArticle post={post} />

      <JsonLd
        data={pageGraphJsonLd(postTrail(post), {
          description: post.description,
          dateModified: post.dateModified.slice(0, 10),
          mainEntity: [postArticle(post)],
        })}
      />
    </Container>
  );
}
