-- Monodot V1 — Production Postgres Schema & Row-Level Security (Supabase Free Tier)
-- Paste into Supabase Dashboard -> SQL Editor -> Run

create extension if not exists "pgcrypto";

-- 1. User Profiles & Codeforces Ownership
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  cf_handle text unique,
  cf_verified boolean not null default false,
  cf_rating integer not null default 1200,
  cf_max_rating integer not null default 1200,
  cf_rank text not null default 'Newbie',
  suspended boolean not null default false,
  daily_prompt_limit integer not null default 40,
  admin_notes text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

-- 2. User Preferences & Goals
create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  target_rating integer not null default 1600,
  target_rank_label text not null default 'Expert',
  daily_problem_goal integer not null default 3,
  hide_tags boolean not null default true,
  learning_format text not null default 'balanced' check (learning_format in ('video', 'balanced', 'docs')),
  preferred_language text not null default 'C++20',
  timezone text not null default 'Asia/Kolkata',
  updated_at timestamptz not null default now()
);

-- 3. Daily Ephemeral Coach Sessions (1 per user per calendar date)
create table if not exists public.daily_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  date_key text not null, -- YYYY-MM-DD in user's timezone
  messages jsonb not null default '[]'::jsonb,
  recommended_problem_ids text[] not null default '{}',
  updated_at timestamptz not null default now(),
  unique (user_id, date_key)
);

-- 4. Manual Bookmarks
create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  problem_id text not null,
  name text not null,
  rating integer,
  tags text[] not null default '{}',
  url text not null,
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, problem_id)
);

-- 5. Curated Study Library (Admin-managed, publicly readable)
create table if not exists public.study_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null,
  source text not null,
  kind text not null check (kind in ('article', 'video')),
  tag text not null,
  duration_label text not null default '10 min read',
  enabled boolean not null default true,
  uses_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- 6. Quick-Fill Prompt Presets (Admin-managed, publicly readable)
create table if not exists public.prompt_presets (
  id uuid primary key default gen_random_uuid(),
  text text not null unique,
  sort_order integer not null default 0,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

-- 7. Singleton Admin Config (Feature flags, AI policy, banners)
create table if not exists public.admin_config (
  id integer primary key default 1 check (id = 1),
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 8. Immutable Append-Only Admin Audit Log
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.profiles(id) on delete set null,
  actor_email text not null,
  category text not null,
  action text not null,
  detail text not null,
  ip_hash text,
  created_at timestamptz not null default now()
);

-- 9. User Support Tickets & Bug Reports
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  user_id uuid references public.profiles(id) on delete set null,
  category text not null check (category in ('bug', 'feature', 'sync', 'other')),
  subject text not null,
  description text not null,
  page_path text not null,
  cf_handle text,
  email text,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  admin_note text,
  created_at timestamptz not null default now()
);

-- 10. Per-Handle Codeforces Sync Cache (prevents hammering CF API at 5k+ users)
create table if not exists public.cf_sync_cache (
  cf_handle text primary key,
  profile_json jsonb not null,
  analytics_json jsonb not null,
  synced_at timestamptz not null default now()
);

-- 11. Shared Codeforces Problem Statements (seeded from open dataset + user paste cache)
create table if not exists public.cf_statements (
  problem_id text primary key,
  name text not null,
  time_limit text not null default '2 seconds',
  memory_limit text not null default '256 megabytes',
  statement jsonb not null default '[]'::jsonb,
  input_spec text not null default '',
  output_spec text not null default '',
  samples jsonb not null default '[]'::jsonb,
  source text not null default 'dataset' check (source in ('curated', 'dataset', 'user-paste', 'ai-summary')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =========================================================================
-- PRODUCTION INDEXES (5,000+ User Scale)
-- =========================================================================
create index if not exists idx_profiles_cf_handle on public.profiles (lower(cf_handle));
create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_daily_sessions_user_date on public.daily_sessions (user_id, date_key);
create index if not exists idx_bookmarks_user_created on public.bookmarks (user_id, created_at desc);
create index if not exists idx_study_resources_tag_enabled on public.study_resources (tag, enabled);
create index if not exists idx_support_tickets_status_created on public.support_tickets (status, created_at desc);
create index if not exists idx_audit_logs_created on public.admin_audit_logs (created_at desc);
create index if not exists idx_cf_sync_cache_synced_at on public.cf_sync_cache (synced_at desc);
create index if not exists idx_cf_statements_source on public.cf_statements (source);

-- =========================================================================
-- ROW-LEVEL SECURITY (RLS)
-- =========================================================================
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.daily_sessions enable row level security;
alter table public.bookmarks enable row level security;
alter table public.study_resources enable row level security;
alter table public.prompt_presets enable row level security;
alter table public.admin_config enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.support_tickets enable row level security;
alter table public.cf_sync_cache enable row level security;
alter table public.cf_statements enable row level security;

-- Authenticated users can insert their own support tickets and view their own submissions
create policy "tickets_insert_own" on public.support_tickets
  for insert with check (auth.uid() = user_id or user_id is null);

create policy "tickets_select_own" on public.support_tickets
  for select using (auth.uid() = user_id);

-- Users can read/update only their own profile (role & suspended locked via server service_role)
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

create policy "settings_all_own" on public.user_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "sessions_all_own" on public.daily_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "bookmarks_all_own" on public.bookmarks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Study resources & prompt presets are read-only for authenticated/public users; writes require service_role
create policy "resources_select_public" on public.study_resources
  for select using (enabled = true);

create policy "presets_select_public" on public.prompt_presets
  for select using (enabled = true);

create policy "cf_statements_select_public" on public.cf_statements
  for select using (true);

-- admin_config & admin_audit_logs have NO public policies -> server service_role ONLY!

-- =========================================================================
-- EXPLICIT SERVER ROLE GRANTS (required when auto-API-grant is disabled)
-- =========================================================================
grant usage on schema public to service_role, authenticated, anon;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select, insert, update, delete on public.profiles, public.user_settings, public.daily_sessions, public.bookmarks, public.support_tickets to authenticated;
grant select on public.study_resources, public.prompt_presets, public.cf_statements to anon, authenticated;
