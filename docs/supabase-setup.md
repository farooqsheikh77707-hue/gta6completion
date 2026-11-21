# Supabase setup

What Phase 2 needs before any of its database work can start, and how to get
it. Figures checked 21 November 2026 — Supabase changes quotas, so confirm
against [supabase.com/pricing](https://supabase.com/pricing) before paying.

Nothing in this repo touches Supabase yet. There is no `@supabase/supabase-js`
dependency and no client code, so none of this can break what is live.

---

## What you will end up with

Two projects and eight environment variables.

| | Project | Plan | Why |
| --- | --- | --- | --- |
| Production | `completion-atlas` | **Pro, $25/mo** | Free projects pause after a week of inactivity, which is fatal for a live site |
| Staging | `completion-atlas-staging` | **Free** | Pausing is fine here; it wakes on use |

**Expected cost: $25/month.** Pro includes the first project; extra projects
on Pro are $10/mo, so putting staging on Free keeps it at $25.

Free tier per project: 500 MB database, 1 GB file storage, 5 GB egress, 2
active projects per organisation, paused after 7 days idle. Pro: 8 GB disk,
250 GB bandwidth, daily backups with 7-day retention, no inactivity pause.

**This is a paid service, so it is your call.** If you would rather not spend
yet, see "Doing it free first" at the end.

---

## Step 1 — Create the account

1. Go to [supabase.com](https://supabase.com) → **Start your project**.
2. Sign in **with GitHub**. It makes the later Vercel and CLI steps easier,
   and it is the same identity you already use for the repo.
3. You will land in an organisation. The default one is fine.

## Step 2 — Create the production project

1. **New project**.
2. **Name:** `completion-atlas`
3. **Database password:** click Generate, then **copy it somewhere safe
   immediately**. It is shown once. You need it for `SUPABASE_DB_URL`, and
   resetting it later means updating every place the URL is stored.
4. **Region:** pick the one closest to your users. If your Vercel deployment
   has a region, match it — every page render that queries the database pays
   the round trip. For a mostly-US/EU audience, `us-east-1` is the usual
   default.
5. Create it, and wait a couple of minutes for provisioning.

## Step 3 — Create the staging project

Repeat Step 2 with the name `completion-atlas-staging`. **Use a different
database password.** Same region.

Staging exists because Rule 9 says migrations get tested somewhere that is not
production. The two migrations in `supabase/migrations/` have never been run,
and reviewing them turned up a privilege-escalation bug — exactly the kind of
thing you want to discover on staging.

## Step 4 — Collect the keys

For **each** project: **Project Settings** (gear icon) → **API**.

| Dashboard label | Goes to |
| --- | --- |
| Project URL | `NEXT_PUBLIC_SUPABASE_URL` |
| `anon` / `public` key — newer projects may call this **publishable** (`sb_publishable_…`) | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `service_role` key — newer projects may call this **secret** (`sb_secret_…`) | `SUPABASE_SERVICE_ROLE_KEY` |

Supabase is mid-migration to the new key naming, so your dashboard may show
either. Match by role, not by label: the one marked public/publishable is
safe in a browser, the one marked service_role/secret is not.

Then **Project Settings** → **Database** → **Connection string**:

- Take the **URI**, and choose the **Session pooler** tab if offered.
- Replace `[YOUR-PASSWORD]` with the password from Step 2.
- That is `SUPABASE_DB_URL`.

### Which connection string, and why it matters

Three are offered and only two work for migrations:

| Option | Port | Use for migrations? |
| --- | --- | --- |
| Direct (`db.<ref>.supabase.co`) | 5432 | Yes, **but IPv6-only** on new projects. Fails on most home and CI networks unless you buy the IPv4 add-on |
| **Session pooler** (`…pooler.supabase.com`) | 5432 | **Yes — use this.** IPv4-friendly, behaves like a real session |
| Transaction pooler | 6543 | **No.** No session state, so advisory locks and prepared statements break, and migration tools rely on both |

If a migration hangs or reports a network error, this is almost always why.

## Step 5 — Write `.env.local`

Create `.env.local` in the repository root. It is already in `.gitignore`
(verified: `.gitignore:34 .env*`), so it will not be committed — but never
paste these values into a chat, an issue or a commit.

```bash
# --- Production ---
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_DB_URL=postgresql://postgres.xxxxxxxx:PASSWORD@aws-0-us-east-1.pooler.supabase.com:5432/postgres

# --- Staging (same four, STAGING_ prefixed) ---
STAGING_NEXT_PUBLIC_SUPABASE_URL=https://yyyyyyyy.supabase.co
STAGING_NEXT_PUBLIC_SUPABASE_ANON_KEY=...
STAGING_SUPABASE_SERVICE_ROLE_KEY=...
STAGING_SUPABASE_DB_URL=postgresql://postgres.yyyyyyyy:PASSWORD@aws-0-us-east-1.pooler.supabase.com:5432/postgres
```

Keep the existing `.env.local` contents if you have any — add to the file,
do not replace it.

### The one rule that matters most

`NEXT_PUBLIC_` is not decoration. Next.js inlines any variable with that
prefix into the JavaScript bundle sent to every visitor.

- The anon key **is** meant to be public. It is safe there because
  row-level security governs what it can reach.
- The service-role key **bypasses row-level security entirely**. Prefixing it
  `NEXT_PUBLIC_` would publish full read-write access to your database to
  anyone who opens dev tools.

There is no recovering from that quietly — the key is in every cached copy of
the bundle. If it ever happens, rotate it in Project Settings → API
immediately.

## Step 6 — Set the production variables in Vercel

Vercel → your project → **Settings** → **Environment Variables**.

Add the **four production** variables only. Not the `STAGING_` ones — Vercel
has no use for them and it is one more place a secret could leak.

| Variable | Environments |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Production, Preview |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production, Preview |
| `SUPABASE_SERVICE_ROLE_KEY` | **Production only** |
| `SUPABASE_DB_URL` | **Production only** |

Keeping the two secrets out of Preview matters: preview deployments get
public URLs, and a leaked preview is a leaked production database.

**Environment variables only apply to new builds.** Redeploy afterwards, or
nothing changes.

## Step 7 — Install the CLI (optional, recommended)

Rule 9 wants migrations tested locally before they touch any hosted project.

Global `npm install -g supabase` is **not supported**. Either:

```powershell
# Windows, via Scoop
scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
scoop install supabase
```

or, as a dev dependency in this repo:

```powershell
npm install supabase --save-dev
npx supabase --version
```

The local stack (`npx supabase start`) also needs **Docker Desktop**
running. If you would rather not install Docker, skip this — staging covers
Rule 9's requirement, and the CLI is a convenience rather than a blocker.

## Step 8 — Tell me

Say the credentials are in place. Do **not** paste them. I will:

1. Check which variable names are present, never their values.
2. Apply `0001_core_schema.sql` and `0002_search.sql` to **staging** first.
3. Test the row-level security policies there — particularly the two fixes
   from the security review, which have never been executed.
4. Only then apply to production, and write the importer.

---

## What this unblocks

| | |
| --- | --- |
| Phase 2 Step 5 | Database switch, dataset importer, submissions, review queue, Optional Tasks tracker |
| Phase 2 Step 7.3 | Accounts, cross-device sync, offline queue |
| Phase 2 Step 7.1 | Postgres full-text search, replacing the local engine |
| Phase 3 Step 11 | Security review against a real database, backup and restore testing |

## Doing it free first

Both projects on Free costs nothing and is a reasonable way to see the thing
working. The catch is the one-week inactivity pause: a live site whose
database sleeps is worse than one with no database at all.

A sensible middle path: **put both on Free**, let me run the migrations and
the importer against staging, and look at the result. Upgrade production to
Pro only when you are ready to actually switch the live site over. Nothing
about the setup changes — upgrading is a button, and the keys stay the same.

## If you would rather not do any of this yet

Everything live today runs from JSON files in `/content` with no database, and
will keep working indefinitely. Supabase buys accounts, cross-device sync and
community submissions. It does not make the existing tracker better.

If the honest priority is more sourced game data rather than more
infrastructure, saying so is a perfectly good answer — and the two migrations
will still be sitting here, reviewed, whenever you want them.
