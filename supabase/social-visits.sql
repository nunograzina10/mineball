-- Who comes to Myneball from Instagram and TikTok, and how far they get. Run once in the Supabase SQL editor, after
-- admin-invites.sql. Safe to run again. How it fits together is in docs/SOCIAL_RADAR.md.
--
-- The numbers live in PostHog, which only holds people who said yes to usage stats. admin_social_visits() asks PostHog for
-- counts when an admin opens the Social view. It never returns a person, only totals for each day and network.
-- The PostHog key is kept in the Vault. It can be replaced or removed from the page, never read back.

create extension if not exists http with schema extensions;

create or replace function public.admin_social_visits()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  k text; r extensions.http_response;
  -- A person belongs to the network of their first visit from social, and to the day of it. Only what they did after that counts.
  -- utm_source comes from the links in the bios. The referrer catches a link without it. The app's own test card isn't a sale.
  q constant text := $q$
    with hits as (
      select person_id, timestamp, event, toString(properties.mode) as mode, toString(properties.adding_player) as another,
        multiIf(lower(toString(properties.utm_source)) in ('instagram', 'tiktok'), lower(toString(properties.utm_source)),
          toString(properties.$referring_domain) in ('instagram.com', 'www.instagram.com', 'l.instagram.com'), 'instagram',
          toString(properties.$referring_domain) in ('tiktok.com', 'www.tiktok.com'), 'tiktok', '') as net
      from events where timestamp > now() - interval 57 day
    ), people as (
      select person_id, argMinIf(net, timestamp, net != '') as network, minIf(timestamp, net != '') as came,
        maxIf(timestamp, event in ('signup_email_sent', 'signed_up') or (event = 'player_created' and another != 'true')) >= came as account,
        maxIf(timestamp, event = 'player_created' and another != 'true') >= came as player,
        maxIf(timestamp, event = 'checkout_started') >= came as checkout,
        maxIf(timestamp, event = 'checkout_completed' and mode = 'stripe') >= came as ticket
      from hits group by person_id having countIf(net != '') > 0
    )
    select toString(toDate(toTimeZone(came, 'Europe/Lisbon'))) as day, network, count() as visitors,
      countIf(account) as accounts, countIf(player) as players, countIf(checkout) as checkouts, countIf(ticket) as tickets
    from people group by day, network order by day limit 200$q$;
begin
  perform public.require_admin();
  select decrypted_secret into k from vault.decrypted_secrets where name = 'posthog_read_key';
  if k is null then return jsonb_build_object('connected', false); end if;
  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '6500');
    r := extensions.http(('POST', 'https://eu.posthog.com/api/projects/423048/query/',
      array[extensions.http_header('Authorization', 'Bearer ' || k)], 'application/json',
      jsonb_build_object('name', 'control centre: people from social', 'query', jsonb_build_object('kind', 'HogQLQuery', 'query', q))::text
    )::extensions.http_request);
    if r.status = 200 then
      return jsonb_build_object('connected', true, 'rows', (select coalesce(jsonb_agg(jsonb_build_object(
          'day', x->>0, 'network', x->>1, 'visitors', (x->>2)::int, 'accounts', (x->>3)::int, 'players', (x->>4)::int, 'checkouts', (x->>5)::int, 'tickets', (x->>6)::int)), '[]'::jsonb)
        from jsonb_array_elements(r.content::jsonb->'results') x));
    end if;
  exception when others then
    return jsonb_build_object('connected', true, 'error', 'late');
  end;
  return jsonb_build_object('connected', true, 'error', case when r.status in (401, 403) then 'key' when r.status = 429 then 'limit' else 'late' end);
end;
$$;

create or replace function public.admin_social_visits_connect(p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare old uuid; v text := nullif(trim(p_key), '');
begin
  perform public.require_admin();
  select id into old from vault.secrets where name = 'posthog_read_key';
  if v is null then delete from vault.secrets where id = old; return; end if;
  if v !~ '^phx_[A-Za-z0-9]{20,200}$' then raise exception 'Not a key'; end if;
  if old is null then perform vault.create_secret(v, 'posthog_read_key'); else perform vault.update_secret(old, v); end if;
end;
$$;

revoke all on function public.admin_social_visits(), public.admin_social_visits_connect(text) from public, anon;
grant execute on function public.admin_social_visits(), public.admin_social_visits_connect(text) to authenticated;
