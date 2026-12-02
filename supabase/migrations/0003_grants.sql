-- Last Ball — explicit table privileges
-- Newer Supabase projects don't automatically grant API roles access to tables
-- created in the SQL editor, which shows up as "permission denied for table ranges".
-- Safe to re-run.

-- Pipeline scripts (secret key → service_role): full access, bypasses RLS.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- App (publishable key → anon/authenticated): only what the app needs.
grant usage on schema public to anon, authenticated;
grant insert on public.verifications to anon, authenticated;
grant usage on all sequences in schema public to anon, authenticated;
grant execute on function public.ranges_near(double precision, double precision, integer) to anon, authenticated;
grant execute on function public.range_by_id(uuid) to anon, authenticated;
