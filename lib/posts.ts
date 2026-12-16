import "server-only";

import fs from "node:fs";
import path from "node:path";

import { parsePost, sortPosts } from "./posts-core";
import type { Post, PostKind } from "./posts-core";

export { POST_BASE, postPath, calendarDate, readingMinutes } from "./posts-core";
export type { Post, PostKind, Block, Inline, PostSource } from "./posts-core";

/** One .md file per post. See lib/posts-core.ts for the format. */
export const POSTS_DIR = path.join(process.cwd(), "content", "posts");

let cache: Post[] | null = null;

/**
 * Every post, newest first. Read once per process: pages are prerendered, so
 * this runs at build time and the files are not needed at runtime.
 */
export function getAllPosts(): Post[] {
  if (cache) return cache;

  const files = fs.existsSync(POSTS_DIR)
    ? fs.readdirSync(POSTS_DIR).filter((name) => name.endsWith(".md"))
    : [];

  cache = sortPosts(
    files.map((name) =>
      parsePost(name, fs.readFileSync(path.join(POSTS_DIR, name), "utf8")),
    ),
  );
  return cache;
}

export function getPosts(kind: PostKind): Post[] {
  return getAllPosts().filter((post) => post.kind === kind);
}

export function findPost(kind: PostKind, slug: string): Post | undefined {
  return getPosts(kind).find((post) => post.slug === slug);
}

/**
 * Other posts to read next: the newest of the same kind first, then the
 * other kind, never the post itself.
 */
export function morePosts(current: Post, limit = 4): Post[] {
  const others = getAllPosts().filter((post) => post.path !== current.path);
  const same = others.filter((post) => post.kind === current.kind);
  const rest = others.filter((post) => post.kind !== current.kind);
  return [...same, ...rest].slice(0, limit);
}
