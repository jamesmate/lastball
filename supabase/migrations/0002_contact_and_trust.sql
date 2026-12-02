-- Last Ball — contact details and data-trust fields
-- Run after 0001_init.sql. Safe to re-run.

alter table public.ranges add column if not exists email text;
-- Where the opening hours came from: 'osm' | 'website' | 'golfer'. Null = no hours.
alter table public.ranges add column if not exists hours_source text
  check (hours_source in ('osm', 'website', 'golfer'));

-- Return types change, so drop and recreate.
drop function if exists public.ranges_near(double precision, double precision, integer);
drop function if exists public.range_by_id(uuid);
drop view if exists public.ranges_api;

create view public.ranges_api as
select
  r.id, r.name,
  st_y(r.location::geometry) as lat,
  st_x(r.location::geometry) as lng,
  r.address, r.website, r.phone, r.email, r.timezone,
  r.rental_clubs, r.floodlit, r.covered_bays, r.ball_tracking, r.grass_tees,
  r.ball_price, r.rental_price, r.last_verified_at, r.source_url,
  r.hours_source, r.extracted_at, r.extraction_confidence,
  (select count(*) from public.verifications v
    where v.range_id = r.id and v.answer <> 'correct'
      and v.created_at > now() - interval '30 days'
      and v.created_at > coalesce(r.last_verified_at, '-infinity'::timestamptz))::int as recent_issue_count,
  (select v.answer from public.verifications v
    where v.range_id = r.id and v.answer <> 'correct'
      and v.created_at > now() - interval '30 days'
    order by v.created_at desc limit 1) as recent_issue,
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
returns setof json
language sql stable security definer set search_path = public as $$
  select (to_jsonb(a) - 'location')::json
  from public.ranges_api a
  where st_dwithin(a.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, least(p_radius_m, 100000))
  order by a.location <-> st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography
  limit 200;
$$;

create function public.range_by_id(p_id uuid)
returns setof json
language sql stable security definer set search_path = public as $$
  select (to_jsonb(a) - 'location')::json from public.ranges_api a where a.id = p_id;
$$;

revoke all on public.ranges_api from anon, authenticated;
grant execute on function public.ranges_near(double precision, double precision, integer) to anon, authenticated;
grant execute on function public.range_by_id(uuid) to anon, authenticated;

-- A golfer saying "correct" also confirms the hours.
create or replace function public.on_verification() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.answer = 'correct' then
    update public.ranges set last_verified_at = new.created_at where id = new.range_id;
  end if;
  return new;
end $$;
