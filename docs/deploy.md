# Deploy, backup and restore

## Environment variables

| Variable | Required | Effect |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Yes in production | Canonical base URL. Falls back to the Vercel production URL, then `http://localhost:3000` |
| `SITE_INDEXING` | To go live | **Exactly** `on` enables indexing. Anything else keeps the whole site noindex |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | No | Loads Plausible. Cookieless; no personal data is ever sent |
| `NEXT_PUBLIC_SUBMISSIONS_URL` | No | Where the evidence form points. Unset means the form copies the report instead |
| `USE_FIXTURES` | Development only | `1` loads `/fixtures` instead of `/content`. Ignored in production |

Three more are deliberately unset, because none can be guessed and publishing
a wrong value is worse than publishing none: `NEXT_PUBLIC_CONTACT_EMAIL`,
`NEXT_PUBLIC_LEGAL_ENTITY` and `NEXT_PUBLIC_LEGAL_JURISDICTION`. Until they
are set, `/contacto` and `/privacidad` show "no configurado" placeholders and
there is no working contact route — the most common AdSense rejection reason.
A test fails on any literal email address in those pages.

**Google Tag Manager is not an environment variable.** The container id is a
constant in `lib/site-config.ts`; see `.env.example` for why, and
`lib/consent.ts` for the consent gating that governs it.

### `SITE_INDEXING` is read at build time

Pages are prerendered, so the `noindex` tags and the sitemap contents are
baked in. **Changing it requires a rebuild**, not just a restart. Setting it
in Vercel and redeploying is the way to go live.

The default is off. Nothing is indexed until someone deliberately flips it.

## The site is live

`https://gta6completion.app` went live and indexable on **9 December 2026**.
Verified at the time: `robots.txt` names the real host on its `Host:` line and
all eleven `Sitemap:` lines, `/sitemap.xml` serves **466** URLs, the ten
section sitemaps sum to exactly 466 with no duplicates, canonicals are correct
on inner pages as well as the homepage, and every hub page reports
`index, follow`. There were zero `vercel.app` strings left in the HTML.

### Set the host before the indexing switch, never after

This is the one ordering lesson worth keeping, because it nearly cost a domain
migration.

The first production deploy had `SITE_INDEXING` set but **not**
`NEXT_PUBLIC_SITE_URL`. `resolveBaseUrl()` fell through to Vercel's own
production URL, so every canonical, every `og:url`, the `robots.txt` host and
all eleven sitemap URLs named `gta6completion-dun.vercel.app` — on a domain
that was serving correctly. Nothing was damaged only because indexing was
still off at that moment, so Google had never been invited to the wrong
hostname. Flip the switch first and you own a set of indexed throwaway URLs,
301s and a change-of-address request.

`.env.local` had the right value the whole time. It is gitignored (`.env*`),
so it never reaches Vercel. Only `.env.example` is tracked.

The order, and the stop condition in the middle of it:

1. Connect the domain and confirm it serves.
2. `NEXT_PUBLIC_SITE_URL` = `https://gta6completion.app`, Production scope.
3. **Redeploy** — both variables are read at build time.
4. **Stop and check `/robots.txt`.** It must name your domain and still say
   noindex. If it names the Vercel URL, step 2 or 3 did not take, and going
   further is the expensive mistake.
5. Only then `SITE_INDEXING` = `on`, and redeploy again.
6. Confirm the sitemap's URL count and that a page reports `index, follow`.
7. Submit the sitemap in Search Console. Use a **Domain** property where you
   can — it covers `www` and both schemes, which a URL-prefix property does
   not. The `google-site-verification` meta tag in `app/layout.tsx` verifies a
   URL-prefix property; keep it after verification, since Google re-checks and
   removing it can revoke access along with the sitemap history.

Do not submit a sitemap before step 6 passes. A sitemap fetched while it is
still an empty `<urlset>` leaves a "couldn't fetch any URLs" state to wait out.

## Going live

```bash
npm ci
npm run validate          # content gate (also runs via prebuild)
npm test                  # 611 tests
npm run typecheck
npm run lint
npm run editorial         # what is still thin, and why
npx tsx scripts/audit.ts  # release checks
SITE_INDEXING=on npm run build
npm run audit:html        # a11y and SEO over the built HTML
npm start & npm run probe:api
```

Every one of those must pass. `npm run validate` runs automatically as
`prebuild`, so a broken content file cannot be deployed even by accident.

### Release gates

The specification lists ten. Current status is in [quality.md](quality.md);
the ones that cannot be met without infrastructure are named there rather
than quietly marked done.

## IndexNow (Bing)

The site uses [IndexNow](https://www.indexnow.org/) so Bing, and the other
engines that share submissions with it, recrawl new and changed pages within
hours instead of waiting for their crawler.

- **The key** is `17fc8aca200f43479f96e48ec87cc17f`, served as plain text at
  `/17fc8aca200f43479f96e48ec87cc17f.txt` from `public/`. It is public by
  design: an engine fetches that file to confirm the submission came from
  whoever controls the domain. It is not a secret and is not an environment
  variable. `tests/indexnow.test.ts` fails if the file and the key in
  `scripts/indexnow.ts` ever disagree.
- **Automatic:** `.github/workflows/indexnow.yml` runs after every production
  deploy (when Vercel's commit status turns green on the head of `main`). It
  checks the key file is live, then posts every URL in `/sitemap.xml` to
  `api.indexnow.org` in one request. Preview deploys are skipped. Its log is
  under the repository's **Actions** tab.
- **By hand:** `npm run indexnow` does the same from your machine.
  `npm run indexnow -- --dry-run` lists what would be sent, and
  `npm run indexnow -- /misiones/a-casa /cartas` submits only those pages.

Response codes: `200` or `202` means accepted (`202` while the engine is still
checking the key). `403` means the key file was not found or did not match;
`422` means a URL was not on this host; `429` means too many submissions.

To change the key: rename the file in `public/`, change `INDEXNOW_KEY` in
`scripts/indexnow.ts`, and update this section. Bing Webmaster Tools shows
IndexNow submissions under its IndexNow page once the site is verified there.

## Backup

### Content

Content is JSON in git. The repository **is** the backup, and every change has
an author, a date and a diff. To recover any previous published state:

```bash
git log --oneline -- content/
git checkout <commit> -- content/
npm run validate
```

`lib/registry-snapshot.json` is committed alongside it, so a restored content
state restores the matching share-link registry.

There is nothing else on the server to back up: no database, no uploads, no
sessions.

### Visitor progress

Stored in the visitor's browser and **never transmitted**, so it cannot be
backed up centrally — by design. Two consequences:

- Clearing browser data loses it. The site says so.
- Export is the backup. It is one button in the tracker, and the file carries
  the content version it was made against.

The app takes an automatic local backup under `gta6-progress-backup` before
the two destructive actions, Replace-on-import and Reset.

## Restore

| What broke | What to do |
| --- | --- |
| Bad content shipped | `git revert` the content commit, rebuild |
| Build is broken | Vercel: promote the previous deployment. It is prerendered, so the old build is a complete working site |
| A visitor lost progress | Import their export file. If they have none, nothing can be recovered — there is no server copy |
| Share links stopped working | Check `npm run validate`: the registry snapshot check fails on any non-append change. Restore `lib/item-registry.ts` from git |

### If the registry was corrupted and shipped

This is the one unrecoverable-in-place failure. Share links created against
the broken registry decode into the wrong items.

1. Restore `lib/item-registry.ts` and `lib/registry-snapshot.json` from the
   last good commit.
2. Rebuild. Links created *before* the bad deploy work again.
3. Links created *during* it are wrong and cannot be fixed, because the
   payload carries no version. Say so publicly rather than letting people
   trust them.

Prevention is the whole point of the snapshot check. Do not bypass it.

## Database

None in use by the running site. The Supabase schema was applied and verified
once, but the live site reads JSON from git and does not connect to it; see
[database.md](database.md) for what exists and the privilege fixes it took to
get there. Nothing in the deploy above depends on it.
