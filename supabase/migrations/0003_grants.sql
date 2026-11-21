-- Completion Atlas: base table privileges.
--
-- WHY THIS EXISTS
--
-- 0001 enables row-level security and defines 20 policies, but never grants
-- SELECT/INSERT/UPDATE/DELETE to the `anon` and `authenticated` roles. That
-- is a real bug, not a tidying-up exercise: RLS filters rows *within* the
-- privileges a role already has. With no grant there is nothing to filter,
-- and every query fails before a policy is ever consulted.
--
-- Confirmed on staging before writing this, as the `anon` role:
--   ERROR 42501: permission denied for table entities
--
-- Reading 0001 did not reveal it. It only showed up by running the thing,
-- which is the argument for having a staging project at all.
--
-- PRINCIPLE
--
-- Least privilege, then let RLS do row filtering on top. A role gets a verb
-- on a table only where a policy exists that is meant to allow it, and the
-- two public roles get no write access to published content at all.
--
-- `anon` is the unauthenticated visitor. `authenticated` is a signed-in user.
-- Editors are not a database role: `is_editor()` is SECURITY DEFINER, so it
-- reads user_profiles as the owner and needs no grant of its own.

-- ---------------------------------------------------------------------------
-- Schema access
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Published content: readable by everyone, writable by nobody
-- ---------------------------------------------------------------------------
-- Write access for editors goes through the policies in 0001 combined with a
-- privileged connection, not through a grant to these two roles. A visitor
-- must never be able to write content, policy or no policy.

grant select on
  entity_types,
  categories,
  regions,
  sources,
  entities,
  completion_requirements,
  entity_relationships,
  missions,
  mission_objectives,
  collectible_sets,
  activities,
  achievements
to anon, authenticated;

-- Locations are gated twice: this grant, plus locations_public_read in 0001,
-- which also requires the accuracy to be one the map may show.
grant select on locations, entity_locations to anon, authenticated;

-- Which source supports which claim is part of the public evidence model.
-- evidence_claims_public_read in 0001 limits it to published entities.
grant select on evidence_claims to anon, authenticated;

-- Deliberately NOT granted to anon or authenticated: content_revisions and
-- verification_history. Both carry changed_by uuids and withdrawn values, and
-- 0001 restricts them to editors. No grant, so the restriction cannot be
-- reached by accident.

-- ---------------------------------------------------------------------------
-- A user's own data
-- ---------------------------------------------------------------------------
-- Every policy on these is `user_id = auth.uid()` in both USING and WITH
-- CHECK, so a grant here cannot reach another user's rows.

grant select, insert, update, delete on
  user_progress,
  user_progress_events,
  saved_filters
to authenticated;

grant usage on sequence saved_filters_id_seq to authenticated;

-- ---------------------------------------------------------------------------
-- Profiles, and the escalation path
-- ---------------------------------------------------------------------------
-- `role` lives on this table and is_editor() reads it, so a user who can
-- write that column can make themselves an editor.
--
-- 0001 narrowed UPDATE to (display_name, settings). That left INSERT: a user
-- creating their own profile row could have set role = 'admin' in the same
-- statement and the WITH CHECK (id = auth.uid()) would have passed, since it
-- only constrains which row, not which columns.
--
-- So INSERT is granted column-by-column too, omitting `role`. It then takes
-- its default of 'user', and changing it requires a privileged connection.

grant select on user_profiles to authenticated;
grant insert (id, display_name, settings) on user_profiles to authenticated;
-- UPDATE (display_name, settings) is already granted by 0001.

-- No DELETE: account deletion cascades from auth.users and should go through
-- a reviewed path, not a client-issued delete.

-- ---------------------------------------------------------------------------
-- Submissions
-- ---------------------------------------------------------------------------
-- Anyone may file one without an account, per 0001's submissions_insert_any.
-- Columns are listed so a submitter cannot set its own moderation status:
-- `status`, `reviewed_by` and `reviewed_at` are not grantable and keep their
-- defaults.

grant insert (user_id, entity_id, requirement_id, note, platform, screenshot_path)
  on user_submissions to anon, authenticated;

grant usage on sequence user_submissions_id_seq to anon, authenticated;

-- Reading back is for the author or an editor, per submissions_read_own.
grant select on user_submissions to authenticated;

-- ---------------------------------------------------------------------------
-- Keep the migration ledger private
-- ---------------------------------------------------------------------------
-- Not secret, but it is operational detail with no reason to be public.

revoke all on schema_migrations from anon, authenticated;
