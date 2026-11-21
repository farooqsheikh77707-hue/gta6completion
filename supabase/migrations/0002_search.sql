-- Completion Atlas: search.
--
-- Postgres full-text search plus pg_trgm for partial names and misspellings,
-- with alternative names indexed, as specified in M6.
--
-- NOT YET RUN AGAINST A DATABASE. There is no Supabase project wired up to
-- this repo, so this has not been applied or tested. Review before running.
--
-- The site currently searches a static index built from /content by
-- lib/search-index.ts, using the engine in lib/search-core.ts. That engine
-- deliberately mirrors what is below â€” the same unaccent + lower
-- normalisation, the same pg_trgm word padding and Jaccard similarity, the
-- same 0.3 threshold, the same field weights â€” so moving search onto this
-- function should not change what people see. The tests in tests/search.test.ts
-- pin the behaviour both sides have to agree on.

-- ---------------------------------------------------------------------------
-- Full-text document
-- ---------------------------------------------------------------------------

-- A generated column and an index expression both require IMMUTABLE
-- functions. Two of the things this file needs are only STABLE, verified on
-- the real server (Postgres 17.12) rather than assumed:
--
--   unaccent(regdictionary, text)  provolatile = s
--   array_to_string(anyarray, text) provolatile = s
--
-- Everything else in the expressions below is already immutable: setweight,
-- tsvector_concat, and to_tsvector(regconfig, text) â€” note the two-argument
-- form, since the single-argument to_tsvector(text) is stable because it
-- reads default_text_search_config.
--
-- So both get a thin immutable wrapper. Asserting immutability is honest in
-- both cases: the dictionary is pinned by full qualification, and joining a
-- text[] with a separator is deterministic. array_to_string is marked stable
-- only because an arbitrary element type could have a non-immutable output
-- function, which does not apply to text.
--
-- Neither wrapper carries a `set search_path` clause. They do not need one:
-- neither is SECURITY DEFINER, so each runs with the caller's own privileges
-- and a hijacked search_path grants nothing, and the only object either
-- resolves is passed fully qualified. `is_editor()` in 0001 is a different
-- case and keeps its clause.
create or replace function immutable_unaccent(text)
  returns text
  language sql
  immutable
  parallel safe
  strict
as $$
  select public.unaccent('public.unaccent'::regdictionary, $1);
$$;

create or replace function immutable_array_to_string(text[], text)
  returns text
  language sql
  immutable
  parallel safe
as $$
  select pg_catalog.array_to_string($1, $2);
$$;

-- Weights, highest first: A the name, B alternative names, C our own prose.
-- Ranking therefore prefers a name match over a mention in a description,
-- which is what lib/search-core.ts does with its score tiers.
alter table entities
  add column search_document tsvector
  generated always as (
    setweight(to_tsvector('english', immutable_unaccent(coalesce(name, ''))), 'A')
    || setweight(
         to_tsvector(
           'english',
           immutable_unaccent(coalesce(immutable_array_to_string(alternative_names, ' '), ''))
         ),
         'B'
       )
    || setweight(to_tsvector('english', immutable_unaccent(coalesce(description, ''))), 'C')
  ) stored;

create index entities_search_document_idx
  on entities using gin (search_document);

-- Trigram index over name and alternative names together, so a misspelling is
-- caught whichever name it was aimed at. 0001 already indexes `name` alone;
-- this covers the combined string the fuzzy path actually compares.
create index entities_search_text_trgm_idx
  on entities using gin (
    (immutable_unaccent(
      lower(name || ' ' || coalesce(immutable_array_to_string(alternative_names, ' '), ''))
    )) gin_trgm_ops
  );

-- Requirements are searchable too, and have their own table.
alter table completion_requirements
  add column search_document tsvector
  generated always as (
    setweight(to_tsvector('english', immutable_unaccent(coalesce(name, ''))), 'A')
    || setweight(to_tsvector('english', immutable_unaccent(coalesce(unlock_note, ''))), 'C')
  ) stored;

create index completion_requirements_search_idx
  on completion_requirements using gin (search_document);

-- ---------------------------------------------------------------------------
-- Query
-- ---------------------------------------------------------------------------

-- Filters are passed as arrays; an empty or null array means "no filter on
-- this facet", matching SearchFilters in lib/search-core.ts.
--
-- Spoilers are NOT filtered here. Spoiler state is per user and per device â€”
-- it lives in the browser, not in the database â€” so the caller applies it,
-- exactly as the static engine does. Rows carry spoiler_level so the caller
-- can; the entity's real name must not be shown while it is hidden.
create or replace function search_entities(
  p_query         text,
  p_kinds         text[] default null,
  p_categories    text[] default null,
  p_regions       text[] default null,
  p_verification  verification_status[] default null,
  p_limit         integer default 50
)
returns table (
  id            text,
  name          text,
  entity_type   text,
  category_id   text,
  region_ids    text[],
  spoiler_level smallint,
  verification_status verification_status,
  rank          real,
  similarity    real
)
language sql
stable
security invoker
set search_path = public
as $$
  with q as (
    select
      nullif(trim(p_query), '')                        as raw,
      websearch_to_tsquery('english', immutable_unaccent(coalesce(p_query, ''))) as ts,
      immutable_unaccent(lower(coalesce(p_query, ''))) as fuzzy
  )
  select
    e.id,
    e.name,
    e.entity_type,
    e.category_id,
    e.region_ids,
    e.spoiler_level,
    e.verification_status,
    ts_rank_cd(e.search_document, q.ts)                as rank,
    similarity(
      immutable_unaccent(
        lower(e.name || ' ' || coalesce(immutable_array_to_string(e.alternative_names, ' '), ''))
      ),
      q.fuzzy
    )                                                  as similarity
  from entities e
  cross join q
  where e.editorial_status = 'published'
    and e.is_removed = false
    and (p_kinds        is null or cardinality(p_kinds)        = 0 or e.entity_type = any (p_kinds))
    and (p_categories   is null or cardinality(p_categories)   = 0 or e.category_id = any (p_categories))
    and (p_regions      is null or cardinality(p_regions)      = 0 or e.region_ids && p_regions)
    and (p_verification is null or cardinality(p_verification) = 0 or e.verification_status = any (p_verification))
    and (
      q.raw is null
      -- Either the full-text query matches, or the name is close enough that
      -- this is probably a misspelling. 0.3 is pg_trgm's own default.
      or e.search_document @@ q.ts
      or similarity(
           immutable_unaccent(
             lower(e.name || ' ' || coalesce(immutable_array_to_string(e.alternative_names, ' '), ''))
           ),
           q.fuzzy
         ) >= 0.3
    )
  -- A real full-text hit outranks a fuzzy one, as in the static engine.
  order by
    (e.search_document @@ q.ts) desc,
    rank desc,
    similarity desc,
    e.name asc
  limit greatest(1, least(coalesce(p_limit, 50), 200));
$$;

comment on function search_entities is
  'Full-text search with a pg_trgm fallback for misspellings. Spoiler filtering is the caller''s job: spoiler state is per device and never stored here.';
