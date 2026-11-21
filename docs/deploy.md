# Deploy, backup and restore

## Environment variables

| Variable | Required | Effect |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Yes in production | Canonical base URL. Falls back to the Vercel production URL, then `http://localhost:3000` |
| `SITE_INDEXING` | To go live | **Exactly** `on` enables indexing. Anything else keeps the whole site noindex |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | No | Loads Plausible. Cookieless; no personal data is ever sent |
| `NEXT_PUBLIC_SUBMISSIONS_URL` | No | Where the evidence form points. Unset means the form copies the report instead |
| `USE_FIXTURES` | Development only | `1` loads `/fixtures` instead of `/content`. Ignored in production |

### `SITE_INDEXING` is read at build time

Pages are prerendered, so the `noindex` tags and the sitemap contents are
baked in. **Changing it requires a rebuild**, not just a restart. Setting it
in Vercel and redeploying is the way to go live.

The default is off. Nothing is indexed until someone deliberately flips it.

## First deploy — the site is not live yet

As of 22 November 2026 `gta6completion.app` serves a **registrar parking
page**: `<title>Parking Page</title>` over port 80, with port 443 closed, so
there is no HTTPS at all. There is no Vercel project and no `.vercel`
directory in the repo. The code is on GitHub; nothing is serving it.

Everything below needs an account only the owner has, so it cannot be
scripted from here. In order:

1. **Import the repo.** On Vercel, New Project → import
   `annabraun015-stack/gta6completion`. It is a private repo, so Vercel needs
   permission to read it. Framework detection should say Next.js; leave the
   build command alone, since `prebuild` already runs the content gate.
2. **Set the environment variables** before the first build, under Settings →
   Environment Variables, Production scope:
   - `NEXT_PUBLIC_SITE_URL` = `https://gta6completion.app`
   - `SITE_INDEXING` = `on` — exactly that, lowercase
   Both are read at **build** time, so setting them after a build means
   redeploying. Getting them in first saves a cycle.
3. **Deploy**, and check the `.vercel.app` URL works before touching DNS.
   Confirm the homepage has no `noindex` meta tag and `/sitemap.xml` lists
   URLs. If indexing is off, those are the two symptoms.
4. **Add the domain.** Settings → Domains → add `gta6completion.app`. Vercel
   then shows the exact DNS records to create — **use the values on that
   screen**, not values from any guide, since they vary by project. It is
   normally an `A` record on the apex and a `CNAME` for `www`.
5. **Change the records at the registrar**, replacing the parking records
   currently pointing at `34.216.117.25` and `54.149.79.189`. Propagation is
   usually minutes but may take hours. Vercel issues the TLS certificate
   automatically once the records resolve, which is what finally opens 443.
6. **Verify live**: HTTPS loads, `/robots.txt` is served, `/sitemap.xml` has
   entries, and no page carries `noindex`.

Then submit the sitemap in Google Search Console. Indexing is not instant;
this is the reason the deploy is worth doing before more content work.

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
