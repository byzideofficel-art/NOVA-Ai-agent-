-- NOVA AI Row Level Security (RLS) Policies
-- Run after supabase/schema.sql

alter table public.profiles enable row level security;
alter table public.admin_users enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.app_settings enable row level security;
alter table public.announcements enable row level security;
alter table public.usage_logs enable row level security;

-- Helper function: checks whether current authenticated user is an active administrator
create or replace function public.is_nova_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users a
    join public.profiles p on p.id = a.user_id
    where a.user_id = auth.uid()
      and p.blocked = false
  );
$$;

-- Helper function: checks whether current authenticated user is not blocked
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.blocked = false
  );
$$;

-- PROFILES
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_nova_admin());

create policy "Users can update own non-privileged profile fields"
  on public.profiles for update
  using (auth.uid() = id and blocked = false)
  with check (auth.uid() = id and blocked = false);

create policy "Admins can manage profiles"
  on public.profiles for all
  using (public.is_nova_admin())
  with check (public.is_nova_admin());

-- ADMIN_USERS
create policy "Admins can view admin registry"
  on public.admin_users for select
  using (public.is_nova_admin() or auth.uid() = user_id);

create policy "Super admins manage admin_users"
  on public.admin_users for all
  using (
    exists (
      select 1 from public.admin_users
      where user_id = auth.uid() and role = 'super_admin'
    )
  );

-- CONVERSATIONS
create policy "Users manage own conversations"
  on public.conversations for all
  using (auth.uid() = user_id and public.is_active_user())
  with check (auth.uid() = user_id and public.is_active_user());

-- MESSAGES
create policy "Users manage own messages"
  on public.messages for all
  using (
    auth.uid() = user_id
    and public.is_active_user()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and public.is_active_user()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

-- APP_SETTINGS
create policy "Public read non-sensitive app settings"
  on public.app_settings for select
  using (true);

create policy "Admins update app settings"
  on public.app_settings for update
  using (public.is_nova_admin())
  with check (public.is_nova_admin());

-- ANNOUNCEMENTS
create policy "Anyone can read active announcements"
  on public.announcements for select
  using (active = true or public.is_nova_admin());

create policy "Admins manage announcements"
  on public.announcements for all
  using (public.is_nova_admin())
  with check (public.is_nova_admin());

-- USAGE_LOGS
create policy "Admins read usage logs"
  on public.usage_logs for select
  using (public.is_nova_admin());

create policy "Users view own usage logs"
  on public.usage_logs for select
  using (auth.uid() = user_id);
