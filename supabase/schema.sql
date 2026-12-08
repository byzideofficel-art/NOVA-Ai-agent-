-- NOVA AI Supabase PostgreSQL Schema
-- Run this script first in the Supabase SQL Editor, then run supabase/rls.sql.

create extension if not exists "pgcrypto";

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'bn')),
  blocked boolean not null default false,
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now()
);

-- 2. Admin Users (Server-verified RBAC source of truth)
create table if not exists public.admin_users (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'super_admin')),
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 3. Conversations
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'New Conversation',
  language text not null default 'auto' check (language in ('en', 'bn', 'auto')),
  model text not null default 'gemini-4-hydrogen',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_conversations_user_updated
  on public.conversations(user_id, updated_at desc);

-- 4. Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  model text not null default 'gemini-4-hydrogen',
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_conversation_created
  on public.messages(conversation_id, created_at asc);

-- 5. Application Settings (Singleton row id = 1)
create table if not exists public.app_settings (
  id integer primary key default 1 check (id = 1),
  active_provider text not null default 'gemini' check (active_provider in ('gemini', 'openai', 'anthropic')),
  active_model text not null default 'gemini-4-hydrogen',
  system_instruction text not null default 'You are NOVA AI, an intelligent bilingual Bengali and English AI assistant.',
  max_daily_requests_per_user integer not null default 100 check (max_daily_requests_per_user between 1 and 5000),
  maintenance_mode boolean not null default false,
  maintenance_message text not null default 'NOVA AI is undergoing scheduled maintenance.',
  public_access boolean not null default true,
  allow_registration boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id)
values (1)
on conflict (id) do nothing;

-- 6. Announcements
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  level text not null default 'info' check (level in ('info', 'warning', 'update')),
  active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 7. Usage Logs (No private message payloads stored)
create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  actor_type text not null check (actor_type in ('user', 'admin', 'guest')),
  action text not null,
  provider text not null,
  model text not null,
  status text not null check (status in ('success', 'error', 'rate_limited')),
  latency_ms integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_usage_logs_created
  on public.usage_logs(created_at desc);

-- Automatically provision profile row when a new auth user registers
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, preferred_language)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', 'NOVA User'),
    case when (new.raw_user_meta_data ->> 'preferred_language') = 'bn' then 'bn' else 'en' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
