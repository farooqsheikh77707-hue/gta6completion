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

## Going live

```bash
npm ci
npm run validate          # content gate (also runs via prebuild)
npm test                  # 417 tests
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

None in use. If one is ever added, see [database.md](database.md) — including
the security findings that must be resolved first, and the note that the
migrations have never been run.
