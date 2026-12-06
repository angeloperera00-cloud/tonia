-- =============================================================================
-- Tonia · storage
--
-- One private table of JSON documents: settings, Tonia's own exercises and foods,
-- workout plans and nutrition plans. The built-in exercise and food libraries ship
-- with the app, so there is nothing to seed.
--
-- Security: Row Level Security is ON and there are NO policies, and the public roles
-- have no privileges: the table is unreachable with the public (anon) key. Only the
-- server reaches it, with the service role key (never sent to the browser).
-- Re-runnable.
-- =============================================================================

create table if not exists public.tonia_documents (
  collection text not null check (collection in ('settings', 'exercise', 'food', 'workout', 'nutrition')),
  id         text not null check (char_length(id) between 1 and 64),
  data       jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

create index if not exists tonia_documents_updated_idx on public.tonia_documents (collection, updated_at desc);

alter table public.tonia_documents enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on public.tonia_documents from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on public.tonia_documents from authenticated';
  end if;
end
$$;
