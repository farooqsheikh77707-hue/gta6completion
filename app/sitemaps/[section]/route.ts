import { getManifest } from "@/lib/content";
import {
  indexableEntries,
  sectionById,
  SITEMAP_SECTIONS,
} from "@/lib/sitemap-entries";
import { absoluteUrl, SITE_INDEXING_ENABLED } from "@/lib/site-config";

/**
 * One sitemap per entity type, at /sitemaps/<type>.xml.
 *
 * Search Console reports coverage per submitted sitemap, so splitting by type
 * is the only way to see which *kind* of page is being dropped. /sitemap.xml
 * still carries everything, so the original submission is untouched.
 */

type RouteParams = { section: string };

export const dynamic = "force-static";

/** The `.xml` lives in the slug, so the files really are named .xml. */
export function generateStaticParams(): RouteParams[] {
  return SITEMAP_SECTIONS.map((section) => ({
    section: `${section.id}.xml`,
  }));
}

export const dynamicParams = false;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<RouteParams> },
) {
  const { section: slug } = await params;
  const section = sectionById(slug.replace(/\.xml$/, ""));

  if (!section) return new Response("Not found", { status: 404 });

  // An empty urlset rather than a 404: the file exists, it just has nothing
  // to offer while indexing is off.
  const entries = SITE_INDEXING_ENABLED ? indexableEntries(section) : [];
  const lastModified = `${getManifest().updatedAt}T00:00:00.000Z`;

  const urls = entries
    .map(
      (entry) =>
        `  <url>\n` +
        `    <loc>${escapeXml(absoluteUrl(entry.path))}</loc>\n` +
        `    <lastmod>${
          entry.lastModified
            ? new Date(entry.lastModified).toISOString()
            : lastModified
        }</lastmod>\n` +
        `    <changefreq>daily</changefreq>\n` +
        `    <priority>${entry.priority}</priority>\n` +
        `  </url>`,
    )
    .join("\n");

  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    (urls ? `${urls}\n` : "") +
    `</urlset>\n`;

  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
