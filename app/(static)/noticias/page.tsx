import type { Metadata } from "next";

import { Container } from "@/components/Container";
import { JsonLd } from "@/components/JsonLd";
import { PostList } from "@/components/PostList";
import {
  indexList,
  indexMetadata,
  indexTrail,
  KIND_COPY,
} from "@/lib/post-pages";
import { getPosts } from "@/lib/posts";
import { pageGraphJsonLd } from "@/lib/structured-data";

const KIND = "noticia" as const;

export function generateMetadata(): Metadata {
  return indexMetadata(KIND);
}

export default function NewsIndexPage() {
  const copy = KIND_COPY[KIND];
  const posts = getPosts(KIND);

  return (
    <Container width="content">
      <h1 className="pt-6 text-page-title">{copy.name}</h1>
      <p className="mt-3 text-muted">{copy.intro}</p>

      {posts.length > 0 ? (
        <PostList posts={posts} />
      ) : (
        <p className="mt-6 text-muted">{copy.empty}</p>
      )}

      <JsonLd
        data={pageGraphJsonLd(indexTrail(KIND), {
          description: copy.description,
          dateModified: posts[0]?.dateModified.slice(0, 10),
          mainEntity: [indexList(KIND)],
        })}
      />
    </Container>
  );
}
