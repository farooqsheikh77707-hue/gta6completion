import fs from "node:fs";
import path from "node:path";

import {
  parsePost,
  POST_BASE,
  PostParseError,
} from "../lib/posts-core";
import type { Post } from "../lib/posts-core";
import { publicMissionSlug } from "../lib/public-slugs";

/**
 * Checks for content/posts/, run by scripts/validate-content.ts and so by
 * every build (`prebuild`).
 *
 * The format itself is checked by parsePost: header fields and lengths, at
 * least two sources, a body that opens with the answer. What needs the rest
 * of the repo is checked here: every link inside the site must land on a page
 * that will exist after the build. A guide that links to a mission without a
 * walkthrough would send its reader to a 404, and nothing else would notice.
 */

type MissionsFile = {
  chapters: Array<{
    items: Array<{
      id: string;
      status: string;
      walkthrough?: { steps?: unknown[] } | null;
    }>;
  }>;
};

/** Same rule as lib/missions.ts: a mission earns a page with 3+ steps. */
const MIN_WALKTHROUGH_STEPS = 3;

function missionSlugsWithPages(root: string): Set<string> {
  const file = path.join(root, "content", "missions.json");
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as MissionsFile;
  const slugs = new Set<string>();

  for (const chapter of data.chapters) {
    for (const mission of chapter.items) {
      const steps = mission.walkthrough?.steps?.length ?? 0;
      if (mission.status === "active" && steps >= MIN_WALKTHROUGH_STEPS) {
        // The public slug, Spanish where agreed: what a link must point at.
        slugs.add(publicMissionSlug(mission.id));
      }
    }
  }
  return slugs;
}

/** Route patterns from app/, route groups removed: "misiones/[slug]". */
function routePatterns(root: string): string[][] {
  const app = path.join(root, "app");
  const out: string[][] = [];

  const walk = (dir: string, parts: string[]) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        const group = entry.name.startsWith("(") && entry.name.endsWith(")");
        walk(path.join(dir, entry.name), group ? parts : [...parts, entry.name]);
      } else if (entry.name === "page.tsx") {
        out.push(parts);
      }
    }
  };

  walk(app, []);
  return out;
}

export function checkPosts(root: string): { issues: string[]; posts: Post[] } {
  const dir = path.join(root, "content", "posts");
  if (!fs.existsSync(dir)) return { issues: [], posts: [] };

  const issues: string[] = [];
  const posts: Post[] = [];

  for (const name of fs.readdirSync(dir).sort()) {
    if (!name.endsWith(".md")) {
      if (!name.startsWith(".")) {
        issues.push(`content/posts/${name}: only .md files belong here`);
      }
      continue;
    }
    try {
      posts.push(parsePost(name, fs.readFileSync(path.join(dir, name), "utf8")));
    } catch (error) {
      if (error instanceof PostParseError) {
        issues.push(...error.issues.map((issue) => `content/posts/${name}: ${issue}`));
      }
      else issues.push(`content/posts/${name}: ${String(error)}`);
    }
  }

  // A guide and a news post may share a slug (different folders), but two
  // posts of one kind may not: the second would never be reachable.
  const seen = new Set<string>();
  for (const post of posts) {
    if (seen.has(post.path)) issues.push(`${post.path}: two posts share this URL`);
    seen.add(post.path);
  }

  const missions = missionSlugsWithPages(root);
  const routes = routePatterns(root);
  const postPaths = new Set(posts.map((post) => post.path));
  const bases = new Set(Object.values(POST_BASE));

  const resolves = (href: string): boolean => {
    const clean = href.split(/[?#]/)[0].replace(/\/$/, "") || "/";
    const parts = clean.split("/").filter(Boolean);

    if (parts[0] === "misiones" && parts.length === 2) {
      return missions.has(parts[1]);
    }
    if (parts.length === 2 && bases.has(`/${parts[0]}`)) {
      return postPaths.has(clean);
    }
    return routes.some(
      (pattern) =>
        pattern.length === parts.length &&
        pattern.every(
          (segment, index) =>
            segment === parts[index] ||
            (segment.startsWith("[") && segment.endsWith("]")),
        ),
    );
  };

  for (const post of posts) {
    const internal = [...new Set(post.links)].filter((href) =>
      href.startsWith("/"),
    );

    for (const href of internal) {
      if (!resolves(href)) {
        issues.push(`${post.path}: links to ${href}, which has no page`);
      }
    }
  }

  return { issues, posts };
}
