-- Sends the welcome email when a parent's email is confirmed. Run once in the Supabase SQL editor,
-- after the welcome-email function is deployed. Setup steps are in docs/EMAIL.md.
--
-- The trigger posts the new user's id to the welcome-email Edge Function. It never blocks sign-up:
-- the call is queued by pg_net, and any error here is swallowed so confirming an email always works.

create extension if not exists pg_net with schema extensions;

-- The function's address and a shared secret live in the Vault. The secret is made here and never
-- leaves the database: the function reads it through welcome_hook_secret(), which only the service role can call.
-- Put your project ref in the address before running.
select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/welcome-email', 'welcome_email_url')
where not exists (select 1 from vault.secrets where name = 'welcome_email_url');
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'welcome_email_secret')
where not exists (select 1 from vault.secrets where name = 'welcome_email_secret');

create or replace function public.welcome_hook_secret()
returns text
language sql
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'welcome_email_secret';
$$;
revoke all on function public.welcome_hook_secret() from public, anon, authenticated;
grant execute on function public.welcome_hook_secret() to service_role;

create or replace function public.send_welcome_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fn_url text;
  fn_secret text;
begin
  select decrypted_secret into fn_url from vault.decrypted_secrets where name = 'welcome_email_url';
  select decrypted_secret into fn_secret from vault.decrypted_secrets where name = 'welcome_email_secret';
  if fn_url is null or fn_secret is null then
    return new;
  end if;
  perform net.http_post(
    url := fn_url,
    body := jsonb_build_object('user_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-welcome-secret', fn_secret),
    timeout_milliseconds := 5000
  );
  return new;
exception when others then
  return new;
end;
$$;
revoke all on function public.send_welcome_email() from public, anon, authenticated;

-- Email and password sign-ups: the email is confirmed later, from the link in the confirm email.
drop trigger if exists welcome_email_on_confirm on auth.users;
create trigger welcome_email_on_confirm
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.send_welcome_email();

-- Google or Apple sign-ups, and projects with "Confirm email" off: the email is confirmed straight away.
drop trigger if exists welcome_email_on_signup on auth.users;
create trigger welcome_email_on_signup
  after insert on auth.users
  for each row
  when (new.email_confirmed_at is not null)
  execute function public.send_welcome_email();

-- To stop welcome emails without removing anything:
--   alter table auth.users disable trigger welcome_email_on_confirm;
--   alter table auth.users disable trigger welcome_email_on_signup;
