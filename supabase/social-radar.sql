-- The social radar: what to post, when, and what happened. Run once in the Supabase SQL editor, after admin-dashboard.sql,
-- admin-invites.sql and the `social` function are in place. Safe to run again. How it all fits is in docs/SOCIAL_RADAR.md.
--
-- Nothing here can be read or changed from the app. The Social view on /dashboard goes through the admin_ functions, which
-- only answer an account in public.admins. The daily run writes with SQL. The `social` function uses the service role.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create table if not exists public.social_settings (
  id boolean primary key default true check (id),
  autopost boolean not null default true,          -- posts go out by themselves once Buffer is connected
  channels jsonb not null default '{}'::jsonb,     -- {"instagram": {"id", "name"}, "tiktok": {...}}, found by the function
  buffer_error text,
  checked_at timestamptz
);
insert into public.social_settings default values on conflict do nothing;

-- What the radar noticed. heat is 1 to 5: how much people are talking about it now.
create table if not exists public.social_signals (
  id bigint generated always as identity primary key,
  seen_on date not null default (now() at time zone 'Europe/Lisbon')::date,
  topic text not null check (topic in ('football', 'basketball', 'kids', 'format', 'calendar')),
  title text not null,
  why text not null,
  source_url text check (source_url ~ '^https://'),
  heat int not null check (heat between 1 and 5),
  until date
);

-- One row for each post on each network.
create table if not exists public.social_posts (
  id bigint generated always as identity primary key,
  slug text not null,
  platform text not null check (platform in ('instagram', 'tiktok')),
  due_at timestamptz not null,
  format text not null constraint social_posts_format_check check (format in ('picture', 'carousel', 'video', 'story')),
  kind text not null check (kind in ('trend', 'how-to', 'motivation', 'promo')),
  sport text not null check (sport in ('football', 'basketball', 'both')),
  lang text not null default 'pt' check (lang in ('pt', 'en', 'es')),
  audience text not null,
  title text not null,
  caption text not null constraint social_posts_caption_check check (length(caption) <= 2200 and (caption <> '' or format = 'story')),  -- a Story has none
  media jsonb not null check (jsonb_typeof(media) = 'array' and jsonb_array_length(media) between 1 and 10),  -- [{"path", "alt"}] in the `social` bucket
  cover_ms int,                                    -- which moment of a video is its cover
  why text not null,
  -- Marks from 0 to 5. What each one means is in docs/SOCIAL_RADAR.md.
  fit numeric not null check (fit between 0 and 5),
  heat numeric not null check (heat between 0 and 5),
  share numeric not null check (share between 0 and 5),
  signup numeric not null check (signup between 0 and 5),
  score int generated always as (round(fit * 6 + heat * 5 + share * 5 + signup * 4)) stored,
  spec jsonb,                                      -- what the studio drew it from
  status text not null default 'planned' check (status in ('planned', 'held', 'sending', 'live', 'failed', 'unsure', 'missed', 'skipped')),
  by_hand boolean not null default false,
  buffer_id text, live_url text, error text,
  sent_at timestamptz,
  metrics jsonb, metrics_at timestamptz,
  made_at timestamptz not null default now(),
  unique (slug, platform)
);
-- For a table made before Stories were added.
alter table public.social_posts drop constraint if exists social_posts_format_check, drop constraint if exists social_posts_caption_check;
alter table public.social_posts add constraint social_posts_format_check check (format in ('picture', 'carousel', 'video', 'story')),
  add constraint social_posts_caption_check check (length(caption) <= 2200 and (caption <> '' or format = 'story')),
  drop constraint if exists social_posts_story_check, add constraint social_posts_story_check check (format <> 'story' or platform = 'instagram');
create index if not exists social_posts_due on public.social_posts (status, due_at);

-- A pass for sending files to the `social` function. It works for 30 minutes, so no lasting key is handed out.
create table if not exists public.social_tickets (
  ticket text primary key default encode(extensions.gen_random_bytes(24), 'hex'),
  expires_at timestamptz not null default now() + interval '30 minutes'
);

alter table public.social_settings enable row level security;
alter table public.social_signals enable row level security;
alter table public.social_posts enable row level security;
alter table public.social_tickets enable row level security;
revoke all on public.social_settings, public.social_signals, public.social_posts, public.social_tickets from public, anon, authenticated;
grant select, insert, update, delete on public.social_settings, public.social_signals, public.social_posts, public.social_tickets to service_role;

-- Pictures and videos. Anyone with the exact address can open one, because Buffer has to fetch them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('social', 'social', true, 52428800, array['image/jpeg', 'image/gif', 'video/mp4'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ---------- For the `social` function only ----------
select vault.create_secret('https://yupvlozyvvdectcwzzxb.supabase.co/functions/v1/social', 'social_url')
where not exists (select 1 from vault.secrets where name = 'social_url');
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'social_secret')
where not exists (select 1 from vault.secrets where name = 'social_secret');

create or replace function public.social_keys()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'secret', (select decrypted_secret from vault.decrypted_secrets where name = 'social_secret'),
    'buffer', (select decrypted_secret from vault.decrypted_secrets where name = 'social_buffer_key'));
$$;

create or replace function public.social_ticket_ok(p_ticket text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.social_tickets where ticket = p_ticket and expires_at > now());
$$;

-- Takes the posts that are due. Each one can only be taken once, so nothing is posted twice. A post more than 2 hours late is
-- left out, because a line about tonight's match is wrong tomorrow.
create or replace function public.social_claim(p_platforms text[])
returns setof public.social_posts language plpgsql security definer set search_path = '' as $$
begin
  update public.social_posts set status = 'missed' where status = 'planned' and due_at < now() - interval '2 hours';
  -- The function stopped halfway through. The post may be out, so a person has to look.
  update public.social_posts set status = 'unsure', error = 'Posting stopped halfway. Check the account before posting it again.'
  where status = 'sending' and buffer_id is null and sent_at < now() - interval '10 minutes';
  update public.social_posts set status = 'unsure', error = 'Buffer took the post but never said it went out. Check the account.'
  where status = 'sending' and buffer_id is not null and sent_at < now() - interval '1 day';
  return query
    update public.social_posts p set status = 'sending', sent_at = now(), error = null
    where p.id in (
      select q.id from public.social_posts q
      where q.status = 'planned' and q.due_at <= now() and q.platform = any (p_platforms)
        and (select autopost from public.social_settings)
      order by q.due_at limit 4 for update skip locked)
    returning p.*;
end;
$$;

-- Wakes the function. It does nothing without a Buffer key.
create or replace function public.social_wake()
returns void language plpgsql security definer set search_path = '' as $$
declare k jsonb := public.social_keys(); u text;
begin
  if k->>'buffer' is null then return; end if;
  select decrypted_secret into u from vault.decrypted_secrets where name = 'social_url';
  perform net.http_post(url := u, body := '{"do":"tick"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-social-secret', k->>'secret'), timeout_milliseconds := 60000);
end;
$$;

revoke all on function public.social_keys(), public.social_ticket_ok(text), public.social_claim(text[]), public.social_wake() from public, anon, authenticated;
grant execute on function public.social_keys(), public.social_ticket_ok(text), public.social_claim(text[]) to service_role;

select cron.schedule('social-post', '*/5 * * * *', 'select public.social_wake()');
select cron.schedule('social-tidy', '17 4 * * *', $$delete from public.social_tickets where expires_at < now()$$);

-- ---------- For the Social view on /dashboard ----------
-- Supabase refuses an update without a WHERE when it comes from the app, even inside these functions.
create or replace function public.admin_social()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'today', to_char(now() at time zone 'Europe/Lisbon', 'YYYY-MM-DD'),
    'connected', exists (select 1 from vault.secrets where name = 'social_buffer_key'),
    'settings', (select to_jsonb(s) - 'id' from public.social_settings s),
    'posts', (select coalesce(jsonb_agg(to_jsonb(p) - 'spec' - 'buffer_id' || jsonb_build_object(
        'day', to_char(p.due_at at time zone 'Europe/Lisbon', 'YYYY-MM-DD'), 'time', to_char(p.due_at at time zone 'Europe/Lisbon', 'HH24:MI')) order by p.due_at, p.id), '[]'::jsonb)
      from public.social_posts p where p.due_at > now() - interval '60 days'),
    'signals', (select coalesce(jsonb_agg(to_jsonb(g) order by g.heat desc, g.id), '[]'::jsonb) from public.social_signals g
      where coalesce(g.until, g.seen_on + 2) >= (now() at time zone 'Europe/Lisbon')::date));
end;
$$;

-- What can be done to one post from the page.
create or replace function public.admin_social_post(p_id bigint, p_do text, p_day date default null, p_time text default null, p_caption text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare n int; t timestamptz;
begin
  perform public.require_admin();
  if p_do = 'hold' then update public.social_posts set status = 'held' where id = p_id and status = 'planned';
  elsif p_do = 'release' then update public.social_posts set status = 'planned' where id = p_id and status = 'held' and due_at > now();
  elsif p_do = 'skip' then update public.social_posts set status = 'skipped' where id = p_id and status in ('planned', 'held', 'missed', 'failed');
  elsif p_do = 'by_hand' then update public.social_posts set status = 'live', by_hand = true, sent_at = now(), error = null where id = p_id and status in ('planned', 'held', 'missed', 'failed', 'unsure');
  elsif p_do = 'edit' then
    if p_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Not a time'; end if;
    t := (p_day::text || ' ' || p_time)::timestamp at time zone 'Europe/Lisbon';
    if t is null or t < now() then raise exception 'That time has passed' using errcode = '22008'; end if;
    update public.social_posts set due_at = t, caption = trim(p_caption), error = null, status = case when status = 'held' then 'held' else 'planned' end
    where id = p_id and status in ('planned', 'held', 'missed', 'failed');
  else raise exception 'Unknown action'; end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'That post has moved on' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.admin_social_autopost(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin perform public.require_admin(); update public.social_settings set autopost = p_on where id; end;
$$;

-- Keeps the Buffer key in the Vault. It can be replaced or removed from the page, never read back.
create or replace function public.admin_social_connect(p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare k uuid; v text := nullif(trim(p_key), '');
begin
  perform public.require_admin();
  select id into k from vault.secrets where name = 'social_buffer_key';
  update public.social_settings set channels = '{}'::jsonb, buffer_error = null, checked_at = null where id;
  if v is null then delete from vault.secrets where id = k; return; end if;
  if length(v) not between 16 and 400 or v ~ '\s' then raise exception 'Not a key'; end if;
  if k is null then perform vault.create_secret(v, 'social_buffer_key'); else perform vault.update_secret(k, v); end if;
  perform public.social_wake();
end;
$$;

revoke all on function public.admin_social(), public.admin_social_post(bigint, text, date, text, text), public.admin_social_autopost(boolean), public.admin_social_connect(text) from public, anon;
grant execute on function public.admin_social(), public.admin_social_post(bigint, text, date, text, text), public.admin_social_autopost(boolean), public.admin_social_connect(text) to authenticated;

-- To stop all posting at once: update public.social_settings set autopost = false where id;
