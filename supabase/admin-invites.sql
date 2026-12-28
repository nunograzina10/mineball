-- Invites for early users, made from the Tickets view on https://myneball.com/dashboard. Run once in the Supabase SQL
-- editor, after comped-access.sql and admin-dashboard.sql. Safe to run again.
--
-- An invite is an ordinary access code (comped-access.sql) behind a link such as https://myneball.com/?invite=MB7F3A91C2.
-- These functions only answer an account listed in public.admins. Everyone else gets an error, and create_access_code
-- itself still can't be called from the app.

create or replace function public.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Not an admin' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.require_admin() from public, anon, authenticated;

-- Every access code, newest first, with how many families have used it. Not who.
create or replace function public.admin_invites()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'code', code, 'days', days, 'families', max_uses, 'used', used, 'note', coalesce(note, ''),
      'made', to_char(created_at at time zone 'Europe/Lisbon', 'YYYY-MM-DD'),
      'state', case when expires_at <= now() then 'stopped' when used >= max_uses then 'full' else 'open' end
    ) order by created_at desc, code), '[]'::jsonb)
    from public.access_codes);
end;
$$;
revoke all on function public.admin_invites() from public, anon;
grant execute on function public.admin_invites() to authenticated;

-- Makes a code for a number of families and days, and returns it.
create or replace function public.admin_create_invite(p_families int, p_days int, p_note text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_families is null or p_families not between 1 and 500 or p_days is null or p_days not between 1 and 366 then
    raise exception 'Pick 1 to 500 families and 1 to 366 days';
  end if;
  return public.create_access_code(p_days, p_families, nullif(left(trim(p_note), 60), ''));
end;
$$;
revoke all on function public.admin_create_invite(int, int, text) from public, anon;
grant execute on function public.admin_create_invite(int, int, text) to authenticated;

-- Closes a code to new families. Families who already used it keep their Season Ticket until its end date.
create or replace function public.admin_stop_invite(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.access_codes set expires_at = now() where code = p_code and (expires_at is null or expires_at > now());
  return found;
end;
$$;
revoke all on function public.admin_stop_invite(text) from public, anon;
grant execute on function public.admin_stop_invite(text) to authenticated;
