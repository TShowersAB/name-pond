-- Name Pond security hardening (2026-12-21). Safe to run more than once.
-- Run in Supabase: SQL Editor > New query > paste > Run.
-- Nothing here changes what the app does; it only tightens permissions and adds limits.

-- 1. Least privilege on tables. Row-level security already blocks these, this is the second lock.
revoke all on public.np_invites  from anon, authenticated;
revoke all on public.np_partners from anon, authenticated;
revoke all on public.np_ponds    from anon, authenticated;
grant select on public.np_partners to authenticated;
grant select, insert, update on public.np_ponds to authenticated;

-- 2. A saved pond must be a JSON object (stops garbage that could break a partner's view).
alter table public.np_ponds drop constraint if exists np_ponds_shape;
alter table public.np_ponds add constraint np_ponds_shape
  check (jsonb_typeof(data) = 'object' and jsonb_typeof(coalesce(data->'names', '[]'::jsonb)) = 'array') not valid;

-- 3. Partner status that cannot be crashed by a malformed partner pond.
create or replace function public.np_partner_status()
returns jsonb language plpgsql security definer stable set search_path = '' as $$
declare me uuid := auth.uid(); pid uuid; em text; d jsonb; nm text; ops jsonb; rem jsonb;
begin
  if me is null then return null; end if;
  select p.partner_id into pid from public.np_partners p where p.user_id = me;
  if pid is null then return null; end if;
  select u.email into em from auth.users u where u.id = pid;
  select pd.data into d from public.np_ponds pd where pd.user_id = pid;
  if jsonb_typeof(d) is distinct from 'object' then d := '{}'::jsonb; end if;
  nm := nullif(trim(left(coalesce(case when jsonb_typeof(d->'fam') = 'object' then d->'fam'->>'a' end, ''), 40)), '');
  if nm is null or nm = 'Me' then nm := split_part(coalesce(em, 'Partner'), '@', 1); end if;
  if jsonb_typeof(d->'names') = 'array' then
    select coalesce(jsonb_agg(jsonb_build_object('n', left(x->>'name', 60), 'l', (x->>'liked') = 'true',
                                                 'k', (x->>'kept') = 'true', 'v', x->'votes'->>'a')), '[]'::jsonb)
      into ops
      from jsonb_array_elements(d->'names') x
     where jsonb_typeof(x) = 'object'
       and ((x->>'liked') = 'true' or (x->>'kept') = 'true'
            or (case when jsonb_typeof(x->'votes') = 'object' then x->'votes'->>'a' else '' end) in ('love','maybe','no'));
  else
    ops := '[]'::jsonb;
  end if;
  rem := case when jsonb_typeof(d->'removed') = 'array' then d->'removed' else '[]'::jsonb end;
  return jsonb_build_object('name', nm, 'email', em, 'ops', ops, 'removed', rem);
end $$;
revoke all on function public.np_partner_status() from public, anon;
grant execute on function public.np_partner_status() to authenticated;

-- 4. Analytics abuse guard: one device can log at most 3000 events a day; names must look like names.
create or replace function public.np_track(payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  hdr      jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  v_country text := nullif(upper(left(coalesce(hdr->>'cf-ipcountry', ''), 2)), '');
  v_region  text := left(nullif(hdr->>'cf-region', ''), 60);
  v_aid    uuid;
  v_sid    uuid;
  dev      jsonb := coalesce(payload->'device', '{}'::jsonb);
  ses      jsonb := coalesce(payload->'session', '{}'::jsonb);
  ev       jsonb;
  v_type   text;
  v_name   text;
  v_ts     timestamptz;
  v_active int;
  n        int := 0;
  allowed  text[] := array['session_start','name_view','name_like','name_unlike','name_keep','name_unkeep','name_remove','name_vote','feature','consent','funnel','error'];
begin
  if v_country in ('XX', 'T1') then v_country := null; end if;
  begin
    v_aid := (payload->>'aid')::uuid;
    v_sid := (payload->>'sid')::uuid;
  exception when others then
    return;
  end;
  if v_aid is null or v_sid is null then return; end if;
  if jsonb_typeof(payload->'events') is distinct from 'array' and payload->'events' is not null then return; end if;
  if pg_column_size(payload) > 60000 then return; end if;
  if (select count(*) from np_events where anon_id = v_aid and ts > now() - interval '1 day') > 3000 then return; end if;

  v_active := least(greatest(coalesce((ses->>'active')::int, 0), 0), 86400);

  insert into np_devices as d (anon_id, device_type, os, browser, platform, screen, lang, tz, country, region, app_version)
  values (v_aid,
          left(dev->>'type', 12), left(dev->>'os', 24), left(dev->>'browser', 24), left(dev->>'platform', 12),
          left(dev->>'screen', 12), left(dev->>'lang', 16), left(dev->>'tz', 48),
          v_country, v_region, left(dev->>'v', 12))
  on conflict (anon_id) do update set
    last_seen   = now(),
    device_type = coalesce(excluded.device_type, d.device_type),
    os          = coalesce(excluded.os, d.os),
    browser     = coalesce(excluded.browser, d.browser),
    platform    = coalesce(excluded.platform, d.platform),
    screen      = coalesce(excluded.screen, d.screen),
    lang        = coalesce(excluded.lang, d.lang),
    tz          = coalesce(excluded.tz, d.tz),
    country     = coalesce(excluded.country, d.country),
    region      = coalesce(excluded.region, d.region),
    app_version = coalesce(excluded.app_version, d.app_version);

  insert into np_sessions as s (id, anon_id, country, active_seconds)
  values (v_sid, v_aid, v_country, v_active)
  on conflict (id) do update set
    last_at        = now(),
    active_seconds = greatest(s.active_seconds, excluded.active_seconds)
  where s.anon_id = excluded.anon_id;

  for ev in select * from jsonb_array_elements(coalesce(payload->'events', '[]'::jsonb)) limit 60 loop
    v_type := ev->>'t';
    continue when v_type is null or not (v_type = any (allowed));
    v_name := left(ev->>'n', 40);
    if v_name is not null and v_name !~ '^[[:alpha:]][[:alpha:]'' -]{0,38}$' then v_name := null; end if;
    begin
      v_ts := to_timestamp((ev->>'ts')::double precision / 1000.0);
    exception when others then
      v_ts := null;
    end;
    if v_ts is null or v_ts > now() + interval '5 minutes' or v_ts < now() - interval '2 days' then v_ts := now(); end if;
    insert into np_events (anon_id, session_id, ts, type, name, cat, props, country)
    values (v_aid, v_sid, v_ts, v_type, v_name,
            case when ev->>'c' in ('f','m','x') then ev->>'c' end,
            case
              when v_type = 'funnel' and jsonb_typeof(ev->'p') = 'object' then
                -- only a step name and the four utm tags (source, medium, campaign, content), each cut to a safe length
                (select coalesce(jsonb_object_agg(key, left(value, 40)), '{}'::jsonb)
                   from jsonb_each_text(ev->'p') where key in ('s','us','um','uc','ud'))
              when v_type = 'error' and jsonb_typeof(ev->'p') = 'object' then
                -- only the kind of error, its type name, file, line, column and HTTP status: never a message
                (select coalesce(jsonb_object_agg(key, left(value, 32)), '{}'::jsonb)
                   from jsonb_each_text(ev->'p') where key in ('k','nm','f','l','c','st'))
              when jsonb_typeof(ev->'p') = 'object' and pg_column_size(ev->'p') < 500 then ev->'p'
              else '{}'::jsonb end,
            v_country);
    n := n + 1;
  end loop;

  update np_sessions set events = events + n where id = v_sid;
  update np_devices d set
    sessions       = (select count(*) from np_sessions where anon_id = v_aid),
    active_seconds = (select coalesce(sum(active_seconds), 0) from np_sessions where anon_id = v_aid)
  where d.anon_id = v_aid;
end;
$$;
revoke all on function public.np_track(jsonb) from public;
grant execute on function public.np_track(jsonb) to anon, authenticated;

-- 5. Data retention: delete anonymous usage older than 24 months (the privacy policy says we do this).
create or replace function public.np_purge_old()
returns void language sql security definer set search_path = public as $$
  delete from np_events   where ts < now() - interval '24 months';
  delete from np_sessions where last_at < now() - interval '24 months';
  delete from np_devices  where last_seen < now() - interval '24 months';
$$;
revoke all on function public.np_purge_old() from public, anon, authenticated;
-- Run it by hand every few months:  select public.np_purge_old();
-- Or schedule it monthly (Database > Extensions > turn on pg_cron first), then run:
--   select cron.schedule('np-purge-old', '0 4 1 * *', 'select public.np_purge_old()');

-- 6. Check afterwards (should list only np_partners: SELECT, and np_ponds: SELECT, INSERT, UPDATE):
select table_name, grantee, string_agg(privilege_type, ',' order by privilege_type) as privileges
  from information_schema.role_table_grants
 where table_schema = 'public' and grantee in ('anon', 'authenticated')
 group by 1, 2 order by 1, 2;
