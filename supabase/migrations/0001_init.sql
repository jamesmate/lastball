-- Last Ball — initial schema
-- Run in the Supabase SQL editor, or `supabase db push` with the CLI.

create extension if not exists postgis;

-- One row per practice facility.
create table if not exists public.ranges (
  id               uuid primary key default gen_random_uuid(),
  osm_id           text unique,                 -- e.g. 'way/123456' — stable key for re-seeding
  name             text not null,
  location         geography(point, 4326) not null,
  address          text,
  website          text,
  phone            text,
  timezone         text not null default 'Asia/Dubai',
  rental_clubs     boolean,
  floodlit         boolean,
  covered_bays     boolean,
  ball_tracking    boolean,
  grass_tees       boolean,
  ball_price       text,                         -- as published, e.g. 'AED 45 / 50 balls'
  rental_price     text,
  source_url       text,                         -- page the details were extracted from
  extracted_at     timestamptz,                  -- when the pipeline last read source_url
  extraction_confidence real,                    -- 0..1 from the extractor
  last_verified_at timestamptz,                  -- last 'correct' answer from a golfer
  hidden           boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists ranges_location_idx on public.ranges using gist (location);

-- Opening hours per weekday, in minutes after local midnight (venue time zone).
-- close/last_ball may exceed 1440 for past-midnight closing.
create table if not exists public.range_hours (
  range_id      uuid not null references public.ranges(id) on delete cascade,
  weekday       smallint not null check (weekday between 0 and 6),  -- 0 = Sunday
  open_min      smallint,
  close_min     smallint,
  last_ball_min smallint,
  primary key (range_id, weekday)
);

-- Golfer feedback from the "Was it open?" box.
create table if not exists public.verifications (
  id         bigint generated always as identity primary key,
  range_id   uuid not null references public.ranges(id) on delete cascade,
  answer     text not null check (answer in ('correct','closed','hours_wrong','no_rentals','other')),
  note       text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists verifications_range_idx on public.verifications (range_id, created_at desc);

-- Keep last_verified_at fresh when someone confirms a listing.
create or replace function public.on_verification() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.answer = 'correct' then
    update public.ranges set last_verified_at = new.created_at where id = new.range_id;
  end if;
  return new;
end $$;

drop trigger if exists verification_touch on public.verifications;
create trigger verification_touch after insert on public.verifications
  for each row execute function public.on_verification();

-- Shape returned to the app. Dropped first so this file can be re-run,
-- even after 0002 has replaced these with wider versions.
drop function if exists public.ranges_near(double precision, double precision, integer);
drop function if exists public.range_by_id(uuid);
drop view if exists public.ranges_api;

create view public.ranges_api as
select
  r.id, r.name,
  st_y(r.location::geometry) as lat,
  st_x(r.location::geometry) as lng,
  r.address, r.website, r.phone, r.timezone,
  r.rental_clubs, r.floodlit, r.covered_bays, r.ball_tracking, r.grass_tees,
  r.ball_price, r.rental_price, r.last_verified_at, r.source_url,
  r.location,
  coalesce(
    (select json_agg(json_build_object(
        'weekday', h.weekday, 'open_min', h.open_min,
        'close_min', h.close_min, 'last_ball_min', h.last_ball_min) order by h.weekday)
     from public.range_hours h where h.range_id = r.id),
    '[]'::json) as hours
from public.ranges r
where not r.hidden;

create function public.ranges_near(p_lat double precision, p_lng double precision, p_radius_m integer)
returns table (
  id uuid, name text, lat double precision, lng double precision, address text, website text, phone text,
  timezone text, rental_clubs boolean, floodlit boolean, covered_bays boolean, ball_tracking boolean,
  grass_tees boolean, ball_price text, rental_price text, last_verified_at timestamptz, source_url text, hours json
)
language sql stable security definer set search_path = public as $$
  select a.id, a.name, a.lat, a.lng, a.address, a.website, a.phone, a.timezone,
         a.rental_clubs, a.floodlit, a.covered_bays, a.ball_tracking, a.grass_tees,
         a.ball_price, a.rental_price, a.last_verified_at, a.source_url, a.hours
  from public.ranges_api a
  where st_dwithin(a.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, least(p_radius_m, 100000))
  order by a.location <-> st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography
  limit 200;
$$;

create function public.range_by_id(p_id uuid)
returns setof json
language sql stable security definer set search_path = public as $$
  select row_to_json(x) from (
    select a.id, a.name, a.lat, a.lng, a.address, a.website, a.phone, a.timezone,
           a.rental_clubs, a.floodlit, a.covered_bays, a.ball_tracking, a.grass_tees,
           a.ball_price, a.rental_price, a.last_verified_at, a.source_url, a.hours
    from public.ranges_api a where a.id = p_id
  ) x;
$$;

-- Row-level security: the browser (anon key) can read via the functions above
-- and add verifications; only the service role (pipeline) writes ranges.
alter table public.ranges enable row level security;
alter table public.range_hours enable row level security;
alter table public.verifications enable row level security;

drop policy if exists "anyone can add a verification" on public.verifications;
create policy "anyone can add a verification" on public.verifications
  for insert to anon, authenticated with check (true);

grant usage on schema public to anon, authenticated;
grant insert on public.verifications to anon, authenticated;
revoke all on public.ranges_api from anon, authenticated;
grant execute on function public.ranges_near(double precision, double precision, integer) to anon, authenticated;
grant execute on function public.range_by_id(uuid) to anon, authenticated;
