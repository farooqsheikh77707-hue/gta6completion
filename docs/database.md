# Database, migrations and security review

## Status: written, never run

`supabase/migrations/` holds two migrations. **Neither has been applied to a
database.** There is no Supabase project wired up to this repo: no project
URL, no keys. They were written from the specification and have not been
executed or tested.

| Migration | Contents |
| --- | --- |
| `0001_core_schema.sql` | Entities, taxonomy, sources, evidence, locations, completion, users, progress, submissions, RLS |
| `0002_search.sql` | `tsvector` columns, GIN indexes, `pg_trgm` indexes, `search_entities` |

The site runs entirely without them, from JSON in `/content`. Everything the
database would do is either done at build time or done in the browser.

## Before running them

1. Read them. They have not been executed, so they have not been debugged.
2. `0002` adds an `immutable_unaccent` wrapper because `unaccent()` is not
   immutable by default and a generated column requires it. This is the
   standard workaround and is safe because the dictionary is pinned in the
   function, but it is worth understanding before you run it.
3. Apply to a scratch project first and check that the generated columns
   populate and the indexes are used (`explain analyze` a real query).
4. Take a backup before applying anything to a project with data in it.

## Search parity

`0002_search.sql` and `lib/search-core.ts` are written to behave the same:
the same `unaccent` + `lower` normalisation, the same `pg_trgm` word padding,
the same Jaccard similarity, the same 0.3 threshold, the same A/B/C field
weighting.

`tests/search.test.ts` pins the parts both sides must agree on, including
`show_trgm('cat')` output. If you change one, change the other and run those
tests.

One difference is deliberate and permanent: **Postgres cannot apply spoiler
filtering.** Spoiler mode is per device and lives in the browser, so the
caller applies it either way. The migration says so in a comment.

---

# Security review

Reviewed against `0001_core_schema.sql` as written. This is a review of code,
not of a running system — nothing here has been tested against a live
database, and it must be redone once one exists.

## What the policies get right

**Public read is limited to published rows.** `entities` and
`completion_requirements` are readable only where
`editorial_status = 'published'`, or by an editor. A draft cannot be read by
the public.

**Locations are doubly gated.** `locations_public_read` requires *both* that
the accuracy is one that may be shown at all (`exact`, `high`,
`approximate`) *and* that the location belongs to a published entity. So the
visibility rule in [map.md](map.md) is enforced in the database as well as in
application code, which is the right place for a rule that must not fail.

**User rows are owner-only.** `user_profiles`, `user_progress`,
`user_progress_events` and `saved_filters` are all `user_id = auth.uid()` for
both `using` and `with check`. A user cannot read or write another user's
progress, and cannot insert a row attributed to someone else.

**`is_editor()` is `security definer` with a pinned `search_path`.** Without
the pinned path this would be exploitable via a shadowed `user_profiles` in a
caller-controlled schema. It is set correctly.

**Submissions are insert-any, read-own.** Anyone can file one without an
account; only the author or an editor can read it back. That matches the
intent of an anonymous evidence queue.

## Fixed during this review

Two findings were serious enough to fix in the migration rather than file.
Both were free to fix because the migration has never been run.

**Privilege escalation via `user_profiles.role`.** The policy was
`for all using (id = auth.uid()) with check (id = auth.uid())`, which let any
authenticated user update their **own role column to `admin`** — and
`is_editor()` reads exactly that column. So any signed-in user could have
made themselves an editor and gained write access to all content.

Fixed by splitting the blanket policy into select/insert/update, then
narrowing the writable columns with a grant, since RLS cannot restrict
columns:

```sql
revoke update on user_profiles from authenticated;
grant update (display_name, settings) on user_profiles to authenticated;
```

**Editorial history was world-readable.** RLS was not enabled on
`content_revisions`, `verification_history` or `evidence_claims`, so with the
anon key all three were fully readable — including `changed_by` uuids and
every withdrawn value. RLS is now on for all three. `evidence_claims` is
public for published entities, because which source supports which claim is
part of the published evidence model; the other two are editor-only.

Neither fix is tested, because there is no database to test against. Verify
both with a real anon-key session before the tables hold anything.

## Findings still to resolve before going live

These are consequences of the migration never having been run. They are
listed because they will bite, not because the design is wrong.

1. **`user_progress` and `user_progress_events` have no foreign key to
   `entities`.** `entity_id` is bare `text`. That is probably intentional —
   progress must survive an entity being renamed or withdrawn, which is the
   same reasoning as "unknown ids are always preserved" in the browser — but
   it means nothing stops a client writing progress against a nonsense id.
   Decide deliberately: either accept it and cap the column length, or
   validate ids in the API layer.

2. **`user_submissions.screenshot_path` points at private R2 object keys.**
   The policy lets an editor read the row, but nothing here governs who can
   fetch the object. That access control lives in R2 and does not exist yet.
   Signed URLs with short expiry, generated server-side, before any upload
   feature ships.

3. **No rate limiting on `submissions_insert_any`.** `with check (true)` on a
   public insert is an open write endpoint. It needs a limiter at the edge
   and ideally a per-IP or per-session constraint in the table before it is
   reachable.

4. **`entity_types`, `categories`, `regions` and `sources` have no RLS.**
   With the anon key they are fully readable. That is acceptable — all four
   are published reference data that the site serves anyway — but it is a
   decision, so it should be a deliberate one rather than an omission. Enable
   RLS with a permissive read policy if only to make the intent explicit.

5. **No admin routes exist yet**, so there is nothing to review on that side.
   When they do: they must check `is_editor()` server-side on every request,
   never trust a client-supplied role claim, and never use the service-role
   key in anything reachable from the browser.

## The service-role key

It bypasses RLS entirely. It must never appear in a `NEXT_PUBLIC_*` variable,
in client code, or in a route handler that is reachable without an editor
check. Nothing in this repo uses it today, which is the easiest time to write
that rule down.
