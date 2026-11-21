-- Completion Atlas: core entity store.
--
-- One canonical entity store powers the map, tracker, search, guides and
-- category pages. No feature keeps its own copy of game data.
--
-- NOT YET RUN AGAINST A DATABASE. Written from the M1 specification; there is
-- no Supabase project wired up in this repo yet, so this has not been applied
-- or tested. Review before running.

create extension if not exists "pg_trgm";
create extension if not exists "unaccent";

-- ---------------------------------------------------------------------------
-- Vocabularies
-- ---------------------------------------------------------------------------

-- Existence and location are verified separately, so this type is applied to
-- both the entity and, independently, to each of its locations.
create type verification_status as enum (
  'gameplay_verified',
  'official_confirmed',
  'corroborated_secondary',
  'reported',
  'community_reported',
  'unverified',
  'disputed'
);

create type editorial_status as enum (
  'draft',
  'researching',
  'needs_gameplay_verification',
  'ready_for_review',
  'approved',
  'published',
  'disputed',
  'archived'
);

create type location_accuracy as enum (
  'exact',
  'high',
  'approximate',
  'unknown',
  'disputed'
);

-- The three completion systems. Never combined into one number.
create type completion_scope as enum ('official_100', 'atlas', 'trophy');

create type completion_method as enum (
  'boolean',
  'count',
  'distinct_entities',
  'currency',
  'set_completion',
  'multi_condition'
);

create type relationship_kind as enum (
  'unlocks',
  'prerequisite',
  'variant_of',
  'belongs_to_set',
  'offered_by',
  'located_at',
  'required_by'
);

create type app_role as enum ('user', 'editor', 'admin');

-- ---------------------------------------------------------------------------
-- Taxonomy
-- ---------------------------------------------------------------------------

create table entity_types (
  id          text primary key,              -- 'mission', 'vehicle', ...
  name        text not null,
  description text,
  created_at  timestamptz not null default now()
);

create table categories (
  id          text primary key,
  parent_id   text references categories (id),
  entity_type text not null references entity_types (id),
  name        text not null,
  slug        text not null unique,
  blurb       text,                           -- our own words, or null
  created_at  timestamptz not null default now()
);

create table regions (
  id         text primary key,
  name       text not null,
  slug       text not null unique,
  parent_id  text references regions (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Sources and evidence
-- ---------------------------------------------------------------------------

create table sources (
  id          text primary key,
  name        text not null,
  url         text,
  publisher   text,
  accessed_at date,
  notes       text,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Entities
-- ---------------------------------------------------------------------------

create table entities (
  id                 text primary key,        -- permanent, never reused
  slug               text not null unique,
  name               text not null,
  alternative_names  text[] not null default '{}',
  entity_type        text not null references entity_types (id),
  category_id        text references categories (id),
  subcategory_id     text references categories (id),
  description        text,                    -- our own words, or null
  region_ids         text[] not null default '{}',
  spoiler_level      smallint not null default 0 check (spoiler_level between 0 and 3),
  availability       text,
  platforms          text[] not null default '{}',
  is_trackable       boolean not null default true,
  editorial_status   editorial_status not null default 'draft',

  -- Verification of the entity's EXISTENCE. Location is verified per location.
  verification_status verification_status not null default 'unverified',
  verified_at         date,
  verified_in         integer,
  agreement           smallint not null default 0,
  conflicts           text[] not null default '{}',

  -- A removed entity stays as a tombstone; it is never deleted.
  is_removed  boolean not null default false,
  removed_reason text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index entities_type_idx     on entities (entity_type);
create index entities_category_idx on entities (category_id);
create index entities_status_idx   on entities (editorial_status);
create index entities_regions_idx  on entities using gin (region_ids);
create index entities_name_trgm    on entities using gin (name gin_trgm_ops);
create index entities_altnames_idx on entities using gin (alternative_names);

-- Which source supports which field of which entity.
create table evidence_claims (
  id          bigserial primary key,
  entity_id   text not null references entities (id) on delete cascade,
  field       text not null,                  -- 'name', 'location', 'required', ...
  source_id   text not null references sources (id),
  status      verification_status not null default 'reported',
  note        text,
  created_at  timestamptz not null default now(),
  unique (entity_id, field, source_id)
);

create index evidence_claims_entity_idx on evidence_claims (entity_id);

create table verification_history (
  id            bigserial primary key,
  entity_id     text not null references entities (id) on delete cascade,
  field         text,
  from_status   verification_status,
  to_status     verification_status not null,
  changed_by    uuid,
  submission_id bigint,
  note          text,
  created_at    timestamptz not null default now()
);

create index verification_history_entity_idx on verification_history (entity_id, created_at desc);

-- Every changed field from every import or edit.
create table content_revisions (
  id          bigserial primary key,
  entity_id   text not null,
  table_name  text not null,
  field       text not null,
  old_value   jsonb,
  new_value   jsonb,
  changed_by  uuid,
  import_id   text,
  created_at  timestamptz not null default now()
);

create index content_revisions_entity_idx on content_revisions (entity_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Locations and map markers
-- ---------------------------------------------------------------------------

-- Normalised atlas coordinates, not geographic ones: x and y run 0-1 over the
-- base image, under a named, versioned transform.
create table locations (
  id                bigserial primary key,
  coordinate_system text not null default 'atlas_map_v1',
  x                 double precision not null check (x >= 0 and x <= 1),
  y                 double precision not null check (y >= 0 and y <= 1),
  region_id         text references regions (id),
  accuracy          location_accuracy not null default 'unknown',
  source_id         text references sources (id),
  verification_status verification_status not null default 'unverified',
  note              text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table entity_locations (
  entity_id   text not null references entities (id) on delete cascade,
  location_id bigint not null references locations (id) on delete cascade,
  is_primary  boolean not null default false,
  primary key (entity_id, location_id)
);

create index entity_locations_location_idx on entity_locations (location_id);

-- ---------------------------------------------------------------------------
-- Type-specific tables
-- ---------------------------------------------------------------------------

create table missions (
  entity_id        text primary key references entities (id) on delete cascade,
  chapter_id       text references categories (id),
  sequence         integer,                   -- suggested order; varies per playthrough
  character        text,                      -- 'jason' | 'lucia' | null
  required_for_100 boolean,                   -- null = not known
  is_missable      boolean not null default false,
  missable_locked_after text,
  missable_permanent    boolean,
  missable_do_before    text,
  missable_alternative  text
);

create table mission_objectives (
  id            bigserial primary key,
  mission_id    text not null references missions (entity_id) on delete cascade,
  step_index    integer not null,
  description   text not null,                -- our own words
  spoiler_level smallint not null default 0,
  is_optional   boolean not null default false,
  unique (mission_id, step_index)
);

create table collectible_sets (
  entity_id       text primary key references entities (id) on delete cascade,
  total_available integer,                    -- null = not confirmed
  total_confirmed boolean not null default false,
  tracked_via     text references entities (id)   -- the requirement it counts toward
);

create table activities (
  entity_id  text primary key references entities (id) on delete cascade,
  giver      text,
  trophy_id  text references entities (id),
  strand     text
);

create table achievements (
  entity_id   text primary key references entities (id) on delete cascade,
  tier        text,                            -- platinum | gold | silver | bronze
  is_hidden   boolean not null default false,
  requirement text                             -- null for unconfirmed conditions
);

-- ---------------------------------------------------------------------------
-- Relationships
-- ---------------------------------------------------------------------------

create table entity_relationships (
  id         bigserial primary key,
  from_id    text not null references entities (id) on delete cascade,
  to_id      text not null references entities (id) on delete cascade,
  kind       relationship_kind not null,
  note       text,
  created_at timestamptz not null default now(),
  unique (from_id, to_id, kind),
  check (from_id <> to_id)
);

create index entity_relationships_to_idx on entity_relationships (to_id, kind);

-- ---------------------------------------------------------------------------
-- Completion
-- ---------------------------------------------------------------------------

create table completion_requirements (
  id              text primary key,
  scope           completion_scope not null,
  method          completion_method not null,
  group_id        text references categories (id),
  name            text not null,
  required        numeric,                    -- null for boolean requirements
  total_available numeric,                    -- null = unbounded or unconfirmed
  -- For distinct_entities: which entities count. Applied server-side.
  eligible_filter jsonb,
  character       text,
  platform        text,
  unlock_note     text,                       -- our own words
  derived_from    text,                       -- e.g. 'missions' for r-story
  -- Reported share of in-game completion. Display only; never multiplied out.
  weight_percent  numeric,
  weight_source_count smallint,
  editorial_status editorial_status not null default 'draft',
  verification_status verification_status not null default 'unverified',
  agreement       smallint not null default 0,
  conflicts       text[] not null default '{}',
  game_version    text,                       -- requirements can change by patch
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index completion_requirements_scope_idx on completion_requirements (scope);

-- ---------------------------------------------------------------------------
-- Users and progress
-- ---------------------------------------------------------------------------

create table user_profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  role       app_role not null default 'user',
  display_name text,
  settings   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Current state per user per entity. Richer than a boolean: see M2.
create table user_progress (
  user_id    uuid not null references auth.users (id) on delete cascade,
  entity_id  text not null,
  state      text not null,                   -- found | completed | scanned | gold | ...
  quantity   numeric,
  metadata   jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, entity_id)
);

-- Append-only event log, so sync can merge rather than overwrite.
create table user_progress_events (
  event_id   uuid primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  entity_id  text not null,
  prev       jsonb,
  next       jsonb not null,
  device_id  text,
  version    integer not null default 1,
  created_at timestamptz not null default now()
);

create index user_progress_events_user_idx on user_progress_events (user_id, created_at desc);

create table saved_filters (
  id         bigserial primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  name       text not null,
  filter     jsonb not null,
  created_at timestamptz not null default now()
);

create table user_submissions (
  id            bigserial primary key,
  user_id       uuid references auth.users (id) on delete set null,
  entity_id     text references entities (id) on delete cascade,
  requirement_id text references completion_requirements (id) on delete cascade,
  note          text,
  platform      text,
  screenshot_path text,                       -- private R2 object key
  status        text not null default 'pending',  -- pending | accepted | rejected
  reviewed_by   uuid,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);

create index user_submissions_status_idx on user_submissions (status, created_at);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table entities               enable row level security;
alter table completion_requirements enable row level security;
alter table locations              enable row level security;
alter table entity_locations       enable row level security;
-- Editorial history carries changed_by uuids and withdrawn values, so it is
-- not public reference data the way categories, regions and sources are.
alter table content_revisions      enable row level security;
alter table verification_history   enable row level security;
alter table evidence_claims        enable row level security;
alter table user_profiles          enable row level security;
alter table user_progress          enable row level security;
alter table user_progress_events   enable row level security;
alter table saved_filters          enable row level security;
alter table user_submissions       enable row level security;

create or replace function is_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from user_profiles
    where id = auth.uid() and role in ('editor', 'admin')
  );
$$;

-- Public read is limited to published content.
create policy entities_public_read on entities
  for select using (editorial_status = 'published' or is_editor());

create policy requirements_public_read on completion_requirements
  for select using (editorial_status = 'published' or is_editor());

-- A location is only publicly readable through a published entity, and only
-- when its accuracy allows it to be shown at all.
create policy locations_public_read on locations
  for select using (
    is_editor()
    or (
      accuracy in ('exact', 'high', 'approximate')
      and exists (
        select 1
        from entity_locations el
        join entities e on e.id = el.entity_id
        where el.location_id = locations.id
          and e.editorial_status = 'published'
      )
    )
  );

create policy entity_locations_public_read on entity_locations
  for select using (
    is_editor()
    or exists (
      select 1 from entities e
      where e.id = entity_locations.entity_id
        and e.editorial_status = 'published'
    )
  );

-- Which source supports which claim is part of the public evidence model, so
-- it is readable for published entities. Who changed what, and when, is not.
create policy evidence_claims_public_read on evidence_claims
  for select using (
    is_editor()
    or exists (
      select 1 from entities e
      where e.id = evidence_claims.entity_id
        and e.editorial_status = 'published'
    )
  );

create policy content_revisions_editor_only on content_revisions
  for all using (is_editor()) with check (is_editor());

create policy verification_history_editor_only on verification_history
  for all using (is_editor()) with check (is_editor());

-- Editors may write content.
create policy entities_editor_write on entities
  for all using (is_editor()) with check (is_editor());

create policy requirements_editor_write on completion_requirements
  for all using (is_editor()) with check (is_editor());

create policy locations_editor_write on locations
  for all using (is_editor()) with check (is_editor());

-- Users see and change only their own rows.
--
-- Split rather than `for all`, because `role` lives on this table and
-- `is_editor()` reads it: a blanket self-update policy would let any user set
-- their own role to 'admin' and become an editor. RLS cannot restrict
-- individual columns, so the writable set is narrowed with a column-level
-- grant underneath these policies.
create policy profiles_own_read on user_profiles
  for select using (id = auth.uid());

create policy profiles_own_insert on user_profiles
  for insert with check (id = auth.uid());

create policy profiles_own_update on user_profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

revoke update on user_profiles from authenticated;
grant update (display_name, settings) on user_profiles to authenticated;

-- Only an editor may change anyone's role, including their own.
create policy profiles_editor_write on user_profiles
  for all using (is_editor()) with check (is_editor());

create policy progress_own on user_progress
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy progress_events_own on user_progress_events
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy saved_filters_own on saved_filters
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Submissions can be made without an account, and read back only by their
-- author or an editor.
create policy submissions_insert_any on user_submissions
  for insert with check (true);

create policy submissions_read_own on user_submissions
  for select using (user_id = auth.uid() or is_editor());

create policy submissions_editor_update on user_submissions
  for update using (is_editor()) with check (is_editor());
