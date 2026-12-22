-- Name Pond: anonymous campaign step counter (run once in the Supabase dashboard SQL Editor).
-- Counts how many visits that arrived through a tagged link (utm_source present) reach three steps:
-- landed, setup_done, first_keep. It stores ONLY: day, utm_source, utm_content, step, a number.
-- No device id, no session id, no IP, no country, no user agent. The same person can be counted more than once
-- (no de-duplication), so read the numbers as approximate. Works without the analytics opt-in, because nothing
-- here identifies anyone. Honours Do Not Track / Global Privacy Control in the app.

create table if not exists public.np_campaign_counts (
  day     date not null default (now() at time zone 'utc')::date,
  source  text not null,
  content text not null default '',
  step    text not null check (step in ('landed','setup_done','first_keep')),
  n       integer not null default 0,
  primary key (day, source, content, step)
);
alter table public.np_campaign_counts enable row level security;   -- no policies: only the function below writes
revoke all on public.np_campaign_counts from anon, authenticated, public;

create or replace function public.np_count(src text, cnt text, stp text)
returns void language plpgsql security definer set search_path = public as $$
declare s text := left(regexp_replace(lower(coalesce(src,'')), '[^a-z0-9_.-]', '', 'g'), 40);
        c text := left(regexp_replace(lower(coalesce(cnt,'')), '[^a-z0-9_.-]', '', 'g'), 40);
begin
  if s = '' or stp not in ('landed','setup_done','first_keep') then return; end if;
  -- abuse guard: at most 300 distinct rows a day, and a hard stop at 200000 hits a day
  if not exists (select 1 from np_campaign_counts where day = (now() at time zone 'utc')::date and source = s and content = c and np_campaign_counts.step = stp) then
    if (select count(*) from np_campaign_counts where day = (now() at time zone 'utc')::date) >= 300 then return; end if;
  end if;
  if (select coalesce(sum(n),0) from np_campaign_counts where day = (now() at time zone 'utc')::date) >= 200000 then return; end if;
  insert into np_campaign_counts as t (source, content, step, n) values (s, c, stp, 1)
  on conflict (day, source, content, step) do update set n = t.n + 1;
end $$;
revoke all on function public.np_count(text, text, text) from public;
grant execute on function public.np_count(text, text, text) to anon, authenticated;

-- report: totals per source/content/step over all days. Any cell under 3 is hidden.
create schema if not exists reports;
create or replace view reports.campaign_steps as
with t as (
  select source, content,
         coalesce(sum(n) filter (where step = 'landed'), 0)     as landed,
         coalesce(sum(n) filter (where step = 'setup_done'), 0) as setup_done,
         coalesce(sum(n) filter (where step = 'first_keep'), 0) as first_keep
  from public.np_campaign_counts group by source, content)
select source, content,
       case when landed     >= 3 then landed     end as landed,
       case when setup_done >= 3 then setup_done end as setup_done,
       case when first_keep >= 3 then first_keep end as first_keep
from t where landed >= 3 or setup_done >= 3 or first_keep >= 3;
-- reports.* is readable only by the dashboard / np_readonly role, never by the app's public key.
