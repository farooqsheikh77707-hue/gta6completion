# Guides and news (`/guias`, `/noticias`)

Added December 2026. One Markdown file per post in `content/posts/`.

## Adding a post

1. Create `content/posts/<slug>.md`. The file name **is** the URL:
   - `"kind": "guia"` → `https://gta6completion.app/guias/<slug>`
   - `"kind": "noticia"` → `https://gta6completion.app/noticias/<slug>`
   Slugs are ASCII: `a-z`, `0-9`, hyphens. Never rename a published file;
   the old URL would 404.
2. The file starts with a JSON header between `---` lines, then the body.
   Copy an existing post. Fields (checked by `lib/posts-core.ts`):
   - `title` 15–65 chars (the `<title>`), optional `h1` up to 120.
   - `description` 80–160 chars (meta description).
   - `summary` 40–320 chars: the answer, shown under the headline.
   - `datePublished`, `dateModified`: `2026-12-16T10:00:00+05:00`.
   - `sources`: **at least two**, each `{publisher, title, url, date}`.
   - `related`: up to 6 internal links `{href, label, note}`.
   - `faq`: up to 8 `{q, a}`; rendered with FAQPage markup.
3. Body Markdown, and nothing more: `##`/`###` headings, paragraphs,
   `-` and `1.` lists, `|` tables, `>` notes, `**bold**`,
   `[text](/internal)` or `[text](https://…)`. No raw HTML: it is shown as
   text. The body must open with a paragraph (the answer, not a heading).
4. `npm run validate` (also run by every build) parses every post and checks
   that each internal link lands on a page that exists, including
   `/misiones/<slug>` (only missions with a walkthrough have pages).

## Writing rules

Follow `docs/content-guidelines.md`. In short, for these posts:

- Nobody here has played the game. The page says so automatically; never
  write "we tried" or "en nuestra partida".
- Guides: compile from at least two sources, say who says what, and show
  where they disagree (that is the information gain).
- News: state as fact only what two independent outlets (or the primary
  document plus one outlet) agree on. Anything from one outlet is attributed
  by name. Never invent dates, numbers or quotes.
- Headings are questions in the reader's words. Short sentences.
- Record the dated Spanish SERP check in `docs/competitor-research/`.

## Publishing

Each post goes in its own pull request. Merging it publishes it: Vercel
deploys `main`, the post appears on its index, on the home page, in
`/sitemap.xml` and `/sitemaps/posts.xml` with its own `lastmod`.

The daily schedule is four posts at 10:00, 13:00, 19:00 and 22:00
Karachi time (UTC+5): guide, news, guide, news. Set `datePublished` to the
slot.
