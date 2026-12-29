-- The texts changed from the Words view on https://myneball.com/dashboard. Run once in the Supabase SQL editor, after
-- admin-dashboard.sql and admin-invites.sql. Safe to run again.
--
-- The site ships with its texts in lang/pt.json and lang/es.json. A row here wins over them, with no deploy. Anyone can
-- read the changed texts, because every visitor needs them. Only an account in public.admins can change them.
-- See docs/LANGUAGES.md.

create table if not exists public.texts (
  lang text not null check (lang in ('en', 'pt', 'es')),
  key text not null check (length(key) between 1 and 1000),
  value text not null check (length(trim(value)) between 1 and 1500),
  updated_at timestamptz not null default now(),
  primary key (lang, key)
);
alter table public.texts enable row level security;
-- No policies and no table rights: the functions below are the only way in.
revoke all on public.texts from public, anon, authenticated;

-- What the app reads: {"English sentence": "text to show"} for one language.
create or replace function public.live_texts(p_lang text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from public.texts where lang = p_lang;
$$;
revoke all on function public.live_texts(text) from public;
grant execute on function public.live_texts(text) to anon, authenticated;

-- What the Words view reads: the same, for all three languages at once.
create or replace function public.admin_texts()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return jsonb_build_object('en', public.live_texts('en'), 'pt', public.live_texts('pt'), 'es', public.live_texts('es'));
end;
$$;
revoke all on function public.admin_texts() from public, anon;
grant execute on function public.admin_texts() to authenticated;

-- Saves one text. No value puts back the text that ships with the site.
create or replace function public.admin_save_text(p_lang text, p_key text, p_value text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_value is null then
    delete from public.texts where lang = p_lang and key = p_key;
  else
    insert into public.texts (lang, key, value) values (p_lang, p_key, trim(p_value))
    on conflict (lang, key) do update set value = excluded.value, updated_at = now();
  end if;
end;
$$;
revoke all on function public.admin_save_text(text, text, text) from public, anon;
grant execute on function public.admin_save_text(text, text, text) to authenticated;
