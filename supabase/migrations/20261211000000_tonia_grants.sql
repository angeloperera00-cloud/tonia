-- Tonia · server access
-- Newer Supabase projects no longer grant table privileges automatically, so the
-- server role is granted access explicitly. anon and authenticated stay without access.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.tonia_documents to service_role;
