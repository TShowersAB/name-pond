-- Name Pond analytics schema (Supabase / Postgres)
-- Run this whole file once in Supabase: SQL Editor > New query > paste > Run.
--
-- Design:
--  * The browser can only call two functions, np_track() and np_forget(). It cannot read or write the tables directly.
--  * Each device has a random anonymous id (a UUID). There are no names, emails, last names, notes or free text.
--  * Country comes from the request headers (Cloudflare adds cf-ipcountry). The IP address is never stored.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables
create table if not exists public.np_devices (
  anon_id        uuid primary key,
  first_seen     timestamptz not null default now(),
  last_seen      timestamptz not null default now(),
  sessions       int         not null default 0,
  active_seconds int         not null default 0,
  device_type    text,   -- phone | tablet | desktop
  os             text,
  browser        text,
  platform       text,   -- web | pwa | ios-app
  screen         text,   -- viewport bucket, e.g. 390x844
  lang           text,
  tz             text,
  country        text,   -- ISO 3166 alpha-2, from request headers
  region         text,
  app_version    text
);

create table if not exists public.np_sessions (
  id             uuid primary key,
  anon_id        uuid not null references public.np_devices(anon_id) on delete cascade,
  started_at     timestamptz not null default now(),
  last_at        timestamptz not null default now(),
  active_seconds int not null default 0,
  events         int not null default 0,
  country        text
);

create table if not exists public.np_events (
  id         bigserial primary key,
  anon_id    uuid not null references public.np_devices(anon_id) on delete cascade,
  session_id uuid,
  ts         timestamptz not null default now(),
  type       text not null,
  name       text,           -- baby name, for name_* events only
  cat        text,           -- f | m | x
  props      jsonb not null default '{}'::jsonb,
  country    text
);

create index if not exists np_events_type_ts  on public.np_events (type, ts);
create index if not exists np_events_name     on public.np_events (name, type);
create index if not exists np_events_anon_ts  on public.np_events (anon_id, ts);
create index if not exists np_sessions_anon   on public.np_sessions (anon_id, started_at);

-- Lock the tables: nobody but the database owner (you, in the dashboard) can read them.
alter table public.np_devices  enable row level security;
alter table public.np_sessions enable row level security;
alter table public.np_events   enable row level security;
revoke all on public.np_devices, public.np_sessions, public.np_events from anon, authenticated;
revoke all on sequence public.np_events_id_seq from anon, authenticated;

-- ---------------------------------------------------------------- ingest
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
  v_ts     timestamptz;
  v_active int;
  n        int := 0;
  allowed  text[] := array['session_start','name_view','name_like','name_unlike','name_keep','name_unkeep','name_remove','name_vote','feature','consent'];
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
    begin
      v_ts := to_timestamp((ev->>'ts')::double precision / 1000.0);
    exception when others then
      v_ts := now();
    end;
    if v_ts > now() + interval '5 minutes' or v_ts < now() - interval '2 days' then v_ts := now(); end if;
    insert into np_events (anon_id, session_id, ts, type, name, cat, props, country)
    values (v_aid, v_sid, v_ts, v_type, left(ev->>'n', 40),
            case when ev->>'c' in ('f','m','x') then ev->>'c' end,
            case when jsonb_typeof(ev->'p') = 'object' and pg_column_size(ev->'p') < 500 then ev->'p' else '{}'::jsonb end,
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

-- Delete everything about one device (the app calls this when someone turns sharing off or taps "Delete my shared data").
create or replace function public.np_forget(aid uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from np_devices where anon_id = aid;
$$;

revoke all on function public.np_track(jsonb) from public;
revoke all on function public.np_forget(uuid)  from public;
grant execute on function public.np_track(jsonb) to anon;
grant execute on function public.np_forget(uuid)  to anon;

-- ---------------------------------------------------------------- reporting views (read them in the Supabase dashboard)
create or replace view public.np_name_stats as
select name,
       max(cat) as cat,
       count(*) filter (where type = 'name_view')   as views,
       count(*) filter (where type = 'name_like')   as likes,
       count(*) filter (where type = 'name_unlike') as unlikes,
       count(*) filter (where type = 'name_keep')   as keeps,
       count(*) filter (where type = 'name_unkeep') as unkeeps,
       count(*) filter (where type = 'name_remove') as removes,
       count(*) filter (where type = 'name_vote' and props->>'v' = 'love')  as loves,
       count(*) filter (where type = 'name_vote' and props->>'v' = 'maybe') as maybes,
       count(*) filter (where type = 'name_vote' and props->>'v' = 'no')    as nos,
       count(distinct anon_id) as people,
       (count(*) filter (where type in ('name_like','name_keep') or (type = 'name_vote' and props->>'v' = 'love'))
        - count(*) filter (where type in ('name_remove') or (type = 'name_vote' and props->>'v' = 'no'))) as net_score
from np_events
where name is not null
group by name;

create or replace view public.np_name_daily as
select date_trunc('day', ts)::date as day, name,
       count(*) filter (where type in ('name_like','name_keep') or (type = 'name_vote' and props->>'v' = 'love')) as positive,
       count(*) filter (where type in ('name_remove') or (type = 'name_vote' and props->>'v' = 'no'))            as negative,
       count(*) filter (where type = 'name_view') as views
from np_events
where name is not null
group by 1, 2;

create or replace view public.np_daily_usage as
select date_trunc('day', s.started_at)::date as day,
       count(distinct s.anon_id)             as active_devices,
       count(*)                              as sessions,
       round(avg(s.active_seconds) / 60.0, 1) as avg_active_minutes,
       (select count(*) from np_devices d where date_trunc('day', d.first_seen) = date_trunc('day', s.started_at)) as new_devices
from np_sessions s
group by 1;

create or replace view public.np_device_mix as
select coalesce(device_type, 'unknown') as device_type, coalesce(os, 'unknown') as os, coalesce(browser, 'unknown') as browser, coalesce(platform, 'web') as platform,
       count(*) as devices
from np_devices group by 1, 2, 3, 4;

create or replace view public.np_country_mix as
select coalesce(country, 'unknown') as country, count(*) as devices, round(avg(active_seconds) / 60.0, 1) as avg_active_minutes
from np_devices group by 1;

create or replace view public.np_feature_usage as
select props->>'f' as feature, count(*) as uses, count(distinct anon_id) as people
from np_events where type = 'feature' group by 1;

create or replace view public.np_retention as
select date_trunc('week', d.first_seen)::date as cohort_week,
       count(*) as devices,
       count(*) filter (where exists (select 1 from np_sessions s where s.anon_id = d.anon_id and s.started_at >= d.first_seen + interval '1 day'))  as came_back_after_1d,
       count(*) filter (where exists (select 1 from np_sessions s where s.anon_id = d.anon_id and s.started_at >= d.first_seen + interval '7 days')) as came_back_after_7d
from np_devices d group by 1;

-- Views run as the owner; keep them private to the dashboard.
revoke all on public.np_name_stats, public.np_name_daily, public.np_daily_usage, public.np_device_mix,
              public.np_country_mix, public.np_feature_usage, public.np_retention from anon, authenticated;
