-- Mine Ball database. Run once in the Supabase SQL editor.
-- Row-level security means each parent can only read and write their own family.

-- One row per parent account. The whole family (players, sessions, rewards, PIN) is stored as JSON.
create table if not exists public.families (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.families enable row level security;

create policy "Parents read their family" on public.families
  for select using ((select auth.uid()) = user_id);
create policy "Parents create their family" on public.families
  for insert with check ((select auth.uid()) = user_id);
create policy "Parents update their family" on public.families
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Parents delete their family" on public.families
  for delete using ((select auth.uid()) = user_id);

-- Premium status. Only the Stripe webhook writes here (it uses the service role key),
-- so a parent can read their plan but can't give themselves Premium.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier text not null default 'free' check (tier in ('free', 'premium')),
  status text not null default 'inactive',
  interval text check (interval in ('month', 'year')),
  current_period_end timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text unique,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;

create policy "Parents read their plan" on public.subscriptions
  for select using ((select auth.uid()) = user_id);

-- Lets a parent delete their own account and, through the cascades above, all their data (GDPR erasure).
create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- Season Tickets given without checkout (grants and access codes) live in comped-access.sql. Run it after this file.
