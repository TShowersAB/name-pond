-- Private reporting views. Read them in the Supabase dashboard (SQL Editor), e.g.
--   select * from reports.name_stats order by net_score desc limit 50;
create schema if not exists reports;
revoke all on schema reports from anon, authenticated, public;

create or replace view reports.name_stats as
select name, max(cat) as cat,
  count(*) filter (where type='name_view') as views,
  count(*) filter (where type='name_like') as likes,
  count(*) filter (where type='name_unlike') as unlikes,
  count(*) filter (where type='name_keep') as keeps,
  count(*) filter (where type='name_unkeep') as unkeeps,
  count(*) filter (where type='name_remove') as removes,
  count(*) filter (where type='name_vote' and props->>'v'='love') as loves,
  count(*) filter (where type='name_vote' and props->>'v'='maybe') as maybes,
  count(*) filter (where type='name_vote' and props->>'v'='no') as nos,
  count(distinct anon_id) as people,
  count(*) filter (where type in ('name_like','name_keep') or (type='name_vote' and props->>'v'='love'))
   - count(*) filter (where type='name_remove' or (type='name_vote' and props->>'v'='no')) as net_score
from public.np_events where name is not null group by name;

create or replace view reports.name_daily as
select ts::date as day, name,
  count(*) filter (where type in ('name_like','name_keep') or (type='name_vote' and props->>'v'='love')) as positive,
  count(*) filter (where type='name_remove' or (type='name_vote' and props->>'v'='no')) as negative,
  count(*) filter (where type='name_view') as views
from public.np_events where name is not null group by 1,2;

create or replace view reports.daily_usage as
with s as (select started_at::date as day, count(distinct anon_id) active_devices, count(*) sessions,
             round(avg(active_seconds)/60.0,1) avg_active_minutes from public.np_sessions group by 1),
     n as (select first_seen::date as day, count(*) new_devices from public.np_devices group by 1)
select s.*, coalesce(n.new_devices,0) new_devices from s left join n using (day);

create or replace view reports.device_mix as
select coalesce(device_type,'unknown') device_type, coalesce(os,'unknown') os, coalesce(browser,'unknown') browser,
  coalesce(platform,'web') platform, count(*) devices
from public.np_devices group by 1,2,3,4;

create or replace view reports.country_mix as
select coalesce(country,'unknown') country, count(*) devices, round(avg(active_seconds)/60.0,1) avg_active_minutes
from public.np_devices group by 1;

create or replace view reports.feature_usage as
select props->>'f' feature, count(*) uses, count(distinct anon_id) people
from public.np_events where type='feature' group by 1;

create or replace view reports.retention as
select date_trunc('week', d.first_seen)::date cohort_week, count(*) devices,
  count(*) filter (where exists (select 1 from public.np_sessions s where s.anon_id=d.anon_id and s.started_at >= d.first_seen + interval '1 day')) came_back_after_1d,
  count(*) filter (where exists (select 1 from public.np_sessions s where s.anon_id=d.anon_id and s.started_at >= d.first_seen + interval '7 days')) came_back_after_7d
from public.np_devices d group by 1;

create or replace view reports.accounts as
select count(*) accounts,
  count(*) filter (where updated_at > now() - interval '7 days') active_7d,
  count(*) filter (where updated_at > now() - interval '30 days') active_30d
from public.np_ponds;

-- ---------------------------------------------------------------- funnel + error reports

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
