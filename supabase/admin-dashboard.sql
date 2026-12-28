-- The numbers behind https://myneball.com/dashboard. Run once in the Supabase SQL editor, after schema.sql and
-- comped-access.sql. Safe to run again.
--
-- The page itself is public, like every file on the site, and holds no data. This function is the lock: it only
-- answers an account listed in public.admins. Everyone else gets an error and no rows.
--
-- Make an account an admin (it has to exist already):
--   insert into public.admins (user_id) select id from auth.users where email = 'you@example.com' on conflict do nothing;
-- Take it away:
--   delete from public.admins where user_id = (select id from auth.users where email = 'you@example.com');
-- See who has it:
--   select u.email, a.added_at from public.admins a join auth.users u on u.id = a.user_id;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- No policies on purpose, and no table rights either: nobody can read or change this list from the app.
revoke all on public.admins from public, anon, authenticated;

-- Families come back as numbers in order of joining. No name, email, message or reward leaves the database, and a goal
-- a family wrote is replaced by a fixed phrase. Families can save any JSON in their own row, so every list, date and
-- number is checked before it is used. One odd row must not stop the page.
create or replace function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  out jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not an admin' using errcode = '42501';
  end if;

  with u as (
    select id, email, created_at, row_number() over (order by created_at, id) as n from auth.users
  ), kids as (
    select f.user_id, k from public.families f, jsonb_array_elements(case when jsonb_typeof(f.data->'kids') = 'array' then f.data->'kids' else '[]'::jsonb end) k
    where jsonb_typeof(k) = 'object'
  ), ses as (
    select user_id, k, s, to_timestamp(ms / 1000) at time zone 'Europe/Lisbon' as at
    from kids, jsonb_array_elements(case when jsonb_typeof(k->'sessions') = 'array' then k->'sessions' else '[]'::jsonb end) s,
      lateral (select case when jsonb_typeof(s->'date') = 'number' then (s->>'date')::numeric end as ms) d
    where ms between 1735689600000 and extract(epoch from now() + interval '1 day') * 1000
  ), p as (
    select user_id, count(*) as players,
      coalesce(bool_or(jsonb_typeof(k->'active') = 'object'), false) as planned,
      count(*) filter (where coalesce(k->'note'->>'text', '') <> '') as messages,
      sum(jsonb_array_length(case when jsonb_typeof(k->'rewards') = 'array' then k->'rewards' else '[]'::jsonb end)) as rewards
    from kids group by 1
  ), c as (
    select user_id, count(*) as checkins, max(at) as last_at from ses group by 1
  ), fam as (
    select u.n, 'Family ' || u.n as family,
      to_char(u.created_at at time zone 'Europe/Lisbon', 'YYYY-MM-DD') as joined,
      coalesce(p.players, 0) as players, coalesce(p.planned, false) as planned,
      coalesce(c.checkins, 0) as checkins, to_char(c.last_at, 'YYYY-MM-DD') as last_checkin,
      coalesce(p.messages, 0) as messages, coalesce(p.rewards, 0) as rewards,
      case when s.tier = 'premium' and s.status in ('active', 'trialing', 'past_due')
          then case s."interval" when 'month' then 'Monthly' else 'Yearly' end
        when g.email is not null then 'Given for free' else 'Free plan' end as ticket,
      coalesce(s.status, '') as ticket_status,
      to_char(coalesce(case when s.tier = 'premium' then s.current_period_end end, g.until) at time zone 'Europe/Lisbon', 'YYYY-MM-DD') as ticket_until
    from u
    left join p on p.user_id = u.id
    left join c on c.user_id = u.id
    left join public.subscriptions s on s.user_id = u.id
    left join public.comps g on g.email = lower(u.email) and (g.until is null or g.until > now())
  ), res as (
    select 'Family ' || u.n as family, u.n || '-' || (s->>'id') as checkin,
      to_char(ses.at, 'YYYY-MM-DD') as day, extract(hour from ses.at)::int as hour,
      case when coalesce(k->>'sport', 'football') = 'basketball' then 'Basketball' else 'Football' end as sport,
      case s->>'type' when 'train' then 'Training' else 'Match' end as type,
      case when s->>'feel' ~ '^[0-3]$' then (s->>'feel')::int end as feel,
      case when s->>'stars' ~ '^[0-9]{1,4}$' then (s->>'stars')::int else 0 end as stars,
      case g->>'cat' when 'pass' then 'Passing' when 'drib' then 'Dribbling' when 'shoot' then 'Shooting'
        when 'def' then 'Defending' when 'team' then 'Teamwork' when 'mind' then 'Mindset' else 'Other' end as skill,
      case when g->>'custom' = 'true' then 'A goal the family wrote' else left(g->>'t', 160) end as goal,
      g->>'result' as result
    from ses join u on u.id = ses.user_id, jsonb_array_elements(case when jsonb_typeof(s->'goals') = 'array' then s->'goals' else '[]'::jsonb end) g
    where ses.at > now() - interval '26 weeks' and g->>'result' in ('did', 'almost', 'not')
    order by ses.at desc limit 5000
  )
  select jsonb_build_object(
    'totals', (select jsonb_agg(t) from (
      select to_char(now() at time zone 'Europe/Lisbon', 'YYYY-MM-DD') as today,
        count(*) filter (where confirmation_sent_at is not null) as confirm_sent,
        count(*) filter (where confirmation_sent_at is not null and email_confirmed_at is not null) as confirm_done,
        to_char(max(confirmation_sent_at) at time zone 'Europe/Lisbon', 'YYYY-MM-DD') as confirm_last,
        count(*) filter (where recovery_sent_at is not null) as reset_sent,
        to_char(max(recovery_sent_at) at time zone 'Europe/Lisbon', 'YYYY-MM-DD') as reset_last,
        count(*) filter (where email_change_sent_at is not null) as change_sent,
        to_char(max(email_change_sent_at) at time zone 'Europe/Lisbon', 'YYYY-MM-DD') as change_last,
        (select count(*) from public.access_codes where expires_at is null or expires_at > now()) as codes,
        round(pg_database_size(current_database()) / 1048576.0, 1) as db_mb
      from auth.users) t),
    'families', (select coalesce(jsonb_agg(to_jsonb(fam) - 'n' order by fam.n), '[]'::jsonb) from fam),
    'results', (select coalesce(jsonb_agg(res), '[]'::jsonb) from res)
  ) into out;
  return out;
end;
$$;
revoke all on function public.admin_dashboard() from public, anon;
grant execute on function public.admin_dashboard() to authenticated;
