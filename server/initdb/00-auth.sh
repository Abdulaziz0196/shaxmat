#!/bin/sh
# Supabase o'rniga: rollar, auth sxemasi va auth.uid() (PostgREST JWT bilan ishlaydi)
set -e
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<SQL
do \$\$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticator') then create role authenticator login noinherit; end if;
end \$\$;
alter role authenticator password '${AUTHENTICATOR_PASSWORD}';
grant anon, authenticated to authenticator;
create schema if not exists auth;
create table if not exists auth.users(
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  raw_user_meta_data jsonb not null default '{}',
  created_at timestamptz not null default now());
create table if not exists auth.refresh_tokens(
  token text primary key,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now());
create or replace function auth.uid() returns uuid language sql stable as \$f\$
  select nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::uuid \$f\$;
grant usage on schema public, auth to anon, authenticated;
do \$\$ begin create publication supabase_realtime; exception when others then null; end \$\$;
SQL
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /schema/schema.sql
