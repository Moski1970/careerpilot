-- CareerPilot Stage 0 schema
-- Course data comes from the National Careers Service course directory (Open Government Licence).
-- All tables have RLS on with no policies: only the server (secret key) can read or write them.

create table if not exists public.providers (
  ukprn text primary key,
  name text not null,
  trading_name text,
  address text,
  town text,
  postcode text,
  website text,
  phone text,
  email text,
  import_batch text not null
);

create table if not exists public.courses (
  course_run_id text primary key,
  course_id text not null,
  provider_ukprn text not null,
  learn_aim_ref text,
  course_name text not null,
  who_for text,
  deliver_mode smallint,       -- 1 classroom, 2 online, 3 work based, 4 blended
  study_mode smallint,         -- 1 full-time, 2 part-time, 3 flexible
  attendance smallint,         -- 1 daytime, 2 evening, 3 weekend, 4 day/block release
  flexible_start boolean,
  start_date date,
  duration_unit smallint,      -- 1 days, 2 weeks, 3 months, 4 years, 5 hours, 6 minutes
  duration_value integer,
  cost numeric,
  cost_description text,
  national boolean,
  regions text,
  location_name text,
  location_address text,
  location_town text,
  location_postcode text,
  lat double precision,
  lng double precision,
  location_email text,
  location_phone text,
  location_website text,
  course_url text,
  entry_requirements text,
  course_type smallint,        -- 1 essential skills, 2 T Levels, 3 HTQ, 4 Free Courses for Jobs, 5 Multiply, 6 Skills Bootcamps
  education_level text,
  updated_date date,
  import_batch text not null,
  search tsvector generated always as (
    setweight(to_tsvector('english', coalesce(course_name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(who_for, '')), 'C')
  ) stored
);

create index if not exists courses_search_idx on public.courses using gin (search);
create index if not exists courses_latlng_idx on public.courses (lat, lng);
create index if not exists courses_batch_idx on public.courses (import_batch);

create table if not exists public.ai_runs (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  task text not null,
  model text not null,
  input_tokens integer,
  output_tokens integer,
  cache_read_tokens integer,
  cache_write_tokens integer,
  est_cost_usd numeric,
  ok boolean not null default true
);

alter table public.providers enable row level security;
alter table public.courses enable row level security;
alter table public.ai_runs enable row level security;

-- Search courses near a point, plus online and national courses.
-- q is a tsquery string built by the server, for example 'team:* | leading:*'.
-- Returns up to max_results local courses and up to half as many online ones,
-- one run per course (the nearest), best matches first.
create or replace function public.search_courses(
  q text,
  p_lat double precision,
  p_lng double precision,
  radius_km double precision default 25,
  include_online boolean default true,
  max_results integer default 15
)
returns table (
  course_run_id text,
  distance_km double precision,
  rank real,
  remote boolean
)
language sql
stable
as $$
  with query as (select to_tsquery('english', q) as tsq),
  matches as (
    select c.course_run_id, c.course_id,
           ts_rank_cd(c.search, query.tsq) as rank,
           (c.deliver_mode = 2 or coalesce(c.national, false)) as remote,
           case when c.lat is null or p_lat is null then null
           else 6371 * 2 * asin(sqrt(
             power(sin(radians(c.lat - p_lat) / 2), 2) +
             cos(radians(p_lat)) * cos(radians(c.lat)) * power(sin(radians(c.lng - p_lng) / 2), 2)
           )) end as distance_km
    from public.courses c, query
    where c.search @@ query.tsq
      and (c.start_date is null or c.start_date >= current_date - 30 or c.flexible_start)
  ),
  local_best as (
    select distinct on (m.course_id) m.course_run_id, m.distance_km, m.rank, false as remote
    from matches m
    where not m.remote and m.distance_km is not null and m.distance_km <= radius_km
    order by m.course_id, m.distance_km
  ),
  remote_best as (
    select distinct on (m.course_id) m.course_run_id, m.distance_km, m.rank, true as remote
    from matches m
    where include_online and m.remote
    order by m.course_id, m.rank desc
  ),
  local_top as (select * from local_best order by rank desc, distance_km limit max_results),
  remote_top as (select * from remote_best order by rank desc limit greatest(max_results / 2, 3))
  select * from local_top
  union all
  select * from remote_top;
$$;
