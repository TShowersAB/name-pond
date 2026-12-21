-- Name Pond: funnel steps, utm campaign tags and error catching (2026-12-21)
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.
-- What changes: np_track() now also accepts two event types, 'funnel' and 'error', and keeps only
-- whitelisted props for them (a step name + 4 utm tags, or an error kind/type/file/line/status).
-- No new tables. Then read results with:
--   select * from reports.funnel;           select * from reports.funnel_by_source;
--   select * from reports.errors;           select * from reports.signin_failures;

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

-- ---------------------------------------------------------------- funnel + error reports
create schema if not exists reports;
revoke all on schema reports from anon, authenticated, public;

-- How many opted-in devices reached each step, and what share of "visit" that is.
-- (Only people who said yes to anonymous usage sharing are counted, so read these as rates, not totals.)
create or replace view reports.funnel as
with s as (select props->>'s' as step, count(distinct anon_id) devices from public.np_events where type='funnel' group by 1),
     v as (select coalesce(max(devices),0) as visits from s where step='visit')
select s.step, s.devices, case when v.visits>0 then round(100.0*s.devices/v.visits,1) end as pct_of_visit
from s, v
order by array_position(array['visit','setup_done','setup_skip','first_like','account_saved','partner_linked','return_d2','return_d7'], s.step), s.step;

-- The same funnel split by where the first visit came from (the utm tags on your links).
-- TikTok video example: ...name-pond.com/?utm_source=tiktok&utm_medium=social&utm_campaign=launch&utm_content=ad1
create or replace view reports.funnel_by_source as
with v as (select anon_id, coalesce(props->>'us','(none)') source, coalesce(props->>'um','(none)') medium,
                  coalesce(props->>'uc','(none)') campaign, coalesce(props->>'ud','(none)') content
           from public.np_events where type='funnel' and props->>'s'='visit')
select v.source, v.medium, v.campaign, v.content,
  count(distinct v.anon_id) visits,
  count(distinct e.anon_id) filter (where e.props->>'s'='setup_done') setup_done,
  count(distinct e.anon_id) filter (where e.props->>'s'='first_like') first_like,
  count(distinct e.anon_id) filter (where e.props->>'s'='account_saved') account_saved,
  count(distinct e.anon_id) filter (where e.props->>'s'='partner_linked') partner_linked,
  count(distinct e.anon_id) filter (where e.props->>'s'='return_d2') return_d2,
  count(distinct e.anon_id) filter (where e.props->>'s'='return_d7') return_d7
from v left join public.np_events e on e.anon_id=v.anon_id and e.type='funnel'
group by 1,2,3,4 order by visits desc;

-- Script errors grouped: the same error type at the same spot is one row.
create or replace view reports.errors as
select props->>'k' kind, props->>'nm' error_type, props->>'f' file, props->>'l' line, props->>'c' col,
  count(*) times, count(distinct anon_id) devices, min(ts) first_seen, max(ts) last_seen
from public.np_events where type='error' and props->>'k' not like 'signin%'
group by 1,2,3,4,5 order by last_seen desc;

-- Failed sign-ins by step and HTTP status (0 = no response / link error), per day.
create or replace view reports.signin_failures as
select ts::date as day, props->>'k' step, coalesce(props->>'st','0') http_status, count(*) failures, count(distinct anon_id) devices
from public.np_events where type='error' and props->>'k' like 'signin%'
group by 1,2,3 order by 1 desc, failures desc;

create or replace view reports.error_daily as
select ts::date as day, count(*) errors, count(distinct anon_id) devices
from public.np_events where type='error' group by 1 order by 1 desc;
