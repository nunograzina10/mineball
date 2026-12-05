-- Season Tickets given without checkout. Run once in the Supabase SQL editor, after schema.sql.
-- Safe to run again: it only creates what's missing and replaces the functions.
--
-- Two ways to give someone the Season Ticket for free:
--   1. Grant it to an email address from the SQL editor (works before they've signed up).
--   2. Hand out an access code that they type in the app, on the Season Ticket screen.
-- Stripe isn't involved in either. A paid subscription always wins over a grant.
--
-- Everyday use, in the SQL editor:
--   select grant_season_ticket('coach@club.pt', '2027-06-30', 'Coach, U10');   -- until a date
--   select grant_season_ticket('tester@mail.pt', now() + interval '3 months');  -- for a while
--   select grant_season_ticket('family@mail.pt');                                -- no end date
--   select revoke_season_ticket('coach@club.pt');
--   select * from comps order by granted_at desc;
--
--   select create_access_code(90, 25, 'FC Foz U10 parents');     -- 90 days, up to 25 families
--   select create_access_code(365, null, 'Testers', '2027-01-31'); -- any number of uses, code stops working after Jan 2027
--   update access_codes set expires_at = now() where code = 'MB7F3A91C2';  -- switch a code off
--   select * from access_codes order by created_at desc;

-- One row per email that has a free Season Ticket. until is null when it has no end date.
-- Keyed by email so a ticket can be given before the person signs up.
create table if not exists public.comps (
  email text primary key check (email = lower(email)),
  until timestamptz,
  note text,
  granted_at timestamptz not null default now()
);
alter table public.comps enable row level security;
-- No policies on purpose: parents only see their own grant through my_comp() below.

-- Codes that give a Season Ticket for a number of days when typed in the app.
create table if not exists public.access_codes (
  code text primary key check (code = upper(code)),
  days int not null check (days > 0),
  max_uses int check (max_uses > 0),
  used int not null default 0,
  expires_at timestamptz,
  note text,
  created_at timestamptz not null default now()
);
alter table public.access_codes enable row level security;

create table if not exists public.code_redemptions (
  code text not null references public.access_codes(code) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code, user_id)
);
alter table public.code_redemptions enable row level security;

-- The signed-in parent's own grant, if it's still running. Needs a confirmed email,
-- so nobody can claim a grant by signing up with someone else's address.
-- Returns no row when there's no grant, and a row with until null when it has no end date.
create or replace function public.my_comp()
returns table (until timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.until
  from public.comps c
  join auth.users u on u.id = auth.uid()
  where c.email = lower(u.email)
    and u.email_confirmed_at is not null
    and (c.until is null or c.until > now());
$$;
revoke all on function public.my_comp() from public, anon;
grant execute on function public.my_comp() to authenticated;

-- Owner only (SQL editor). Granting again replaces the end date.
create or replace function public.grant_season_ticket(p_email text, p_until timestamptz default null, p_note text default null)
returns public.comps
language sql
security definer
set search_path = ''
as $$
  insert into public.comps (email, until, note)
  values (lower(trim(p_email)), p_until, p_note)
  on conflict (email) do update
    set until = excluded.until,
        note = coalesce(excluded.note, public.comps.note),
        granted_at = now()
  returning *;
$$;
revoke all on function public.grant_season_ticket(text, timestamptz, text) from public, anon, authenticated;

-- Owner only. Returns false when that email had no grant.
create or replace function public.revoke_season_ticket(p_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.comps where email = lower(trim(p_email));
  return found;
end;
$$;
revoke all on function public.revoke_season_ticket(text) from public, anon, authenticated;

-- Owner only. Makes a 10-character code such as MB7F3A91C2 and returns it.
create or replace function public.create_access_code(p_days int, p_max_uses int default null, p_note text default null, p_expires_at timestamptz default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  c text;
begin
  loop
    c := 'MB' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    exit when not exists (select 1 from public.access_codes where code = c);
  end loop;
  insert into public.access_codes (code, days, max_uses, note, expires_at)
  values (c, p_days, p_max_uses, p_note, p_expires_at);
  return c;
end;
$$;
revoke all on function public.create_access_code(int, int, text, timestamptz) from public, anon, authenticated;

-- Called from the app. Adds the code's days to the parent's grant (or starts one) and
-- returns the new end date, or null if their grant already has no end date.
-- Each parent can use a given code once.
create or replace function public.redeem_code(p_code text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.access_codes;
  em text;
  cur timestamptz;
  had boolean;
  new_until timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Sign in to use a code';
  end if;
  select lower(email) into em from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if em is null then
    raise exception 'Confirm your email first, then try the code again';
  end if;

  select * into c from public.access_codes
  where code = upper(regexp_replace(p_code, '[\s-]', '', 'g'))
  for update;
  if not found or (c.expires_at is not null and c.expires_at <= now()) then
    raise exception 'That code doesn''t work. Check it and try again';
  end if;
  if exists (select 1 from public.code_redemptions where code = c.code and user_id = auth.uid()) then
    raise exception 'You''ve already used this code';
  end if;
  select until, true into cur, had from public.comps where email = em;
  if had and cur is null then
    return null;  -- already has a Season Ticket with no end date, so the code isn't spent
  end if;
  if c.max_uses is not null and c.used >= c.max_uses then
    raise exception 'That code has no uses left';
  end if;

  insert into public.code_redemptions (code, user_id) values (c.code, auth.uid())
  on conflict do nothing;
  if not found then
    raise exception 'You''ve already used this code';
  end if;
  update public.access_codes set used = used + 1 where code = c.code;

  new_until := greatest(coalesce(cur, now()), now()) + make_interval(days => c.days);
  insert into public.comps (email, until, note) values (em, new_until, 'Code ' || c.code)
  on conflict (email) do update set until = excluded.until, granted_at = now();
  return new_until;
end;
$$;
revoke all on function public.redeem_code(text) from public, anon;
grant execute on function public.redeem_code(text) to authenticated;

-- Deleting an account also removes any grant for its email (GDPR erasure).
-- Replaces the version in schema.sql.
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
  delete from public.comps where email = (select lower(email) from auth.users where id = auth.uid());
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
