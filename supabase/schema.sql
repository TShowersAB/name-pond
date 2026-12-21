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
      v_ts := null;
    end;
    if v_ts is null or v_ts > now() + interval '5 minutes' or v_ts < now() - interval '2 days' then v_ts := now(); end if;
    insert into np_events (anon_id, session_id, ts, type, name, cat, props, country)
    values (v_aid, v_sid, v_ts, v_type, left(ev->>'n', 40),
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
grant execute on function public.np_track(jsonb) to anon, authenticated;
grant execute on function public.np_forget(uuid)  to anon, authenticated;

-- reporting views live in a private 'reports' schema (not exposed to the API). See reports.sql.

-- ================================================================ accounts: one saved pond per signed-in user
-- Sign-in is Supabase Auth with a 6-digit email code. In the dashboard:
--   Authentication > Providers > Email: on, "Confirm email" on.
--   Authentication > Email Templates > Magic Link: include {{ .Token }} so the email shows the code, e.g.
--     <h2>Your Name Pond code</h2><p>Enter this code in Name Pond: <b>{{ .Token }}</b></p>
--   Authentication > URL Configuration > Site URL: https://name-pond.com/ (add https://name-pond.com/** and the old github.io URL to Redirect URLs)

create table if not exists public.np_ponds (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.np_ponds enable row level security;

drop policy if exists np_ponds_select on public.np_ponds;
drop policy if exists np_ponds_insert on public.np_ponds;
drop policy if exists np_ponds_update on public.np_ponds;
create policy np_ponds_select on public.np_ponds for select to authenticated using (user_id = (select auth.uid()));
create policy np_ponds_insert on public.np_ponds for insert to authenticated with check (user_id = (select auth.uid()));
create policy np_ponds_update on public.np_ponds for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.np_ponds from anon;
grant select, insert, update on public.np_ponds to authenticated;

-- size guard: a pond is small; refuse anything huge
alter table public.np_ponds drop constraint if exists np_ponds_size;
alter table public.np_ponds add constraint np_ponds_size check (pg_column_size(data) < 500000);

-- let a signed-in person delete their own account (and, by cascade, their saved pond)
create or replace function public.np_delete_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.np_delete_account() from public, anon;
grant execute on function public.np_delete_account() to authenticated;

-- ---------- partner linking: two accounts, two ponds, each sees the other's likes and passes ----------
create table if not exists public.np_partners (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  partner_id uuid not null references auth.users(id) on delete cascade,
  linked_at  timestamptz not null default now()
);
create index if not exists np_partners_partner on public.np_partners (partner_id);
alter table public.np_partners enable row level security;
drop policy if exists np_partners_select on public.np_partners;
create policy np_partners_select on public.np_partners for select to authenticated using (user_id = (select auth.uid()));

create table if not exists public.np_invites (
  code       text primary key,
  inviter    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists np_invites_inviter on public.np_invites (inviter);
alter table public.np_invites enable row level security;  -- no policies: only the functions below touch it

-- make an invite code (one live code per person, valid 14 days)
create or replace function public.np_partner_invite()
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c text;
begin
  if me is null then raise exception 'sign in first'; end if;
  delete from public.np_invites where inviter = me or created_at < now() - interval '14 days';
  c := translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/=', 'xyz');
  insert into public.np_invites(code, inviter) values (c, me);
  return c;
end $$;

-- accept a code: links the two accounts (replacing any earlier link of either person)
create or replace function public.np_partner_accept(code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); inv uuid;
begin
  if me is null then raise exception 'sign in first'; end if;
  select i.inviter into inv from public.np_invites i
   where i.code = np_partner_accept.code and i.created_at > now() - interval '14 days';
  if inv is null then raise exception 'This partner link has expired or was already used. Ask for a new one.'; end if;
  if inv = me then raise exception 'That is your own partner link. Send it to your partner to open.'; end if;
  delete from public.np_partners where user_id in (me, inv) or partner_id in (me, inv);
  insert into public.np_partners(user_id, partner_id) values (me, inv), (inv, me);
  delete from public.np_invites where inviter = inv;
  return public.np_partner_status();
end $$;

-- the partner's display name and their opinion of each name (nothing else from their pond)
create or replace function public.np_partner_status()
returns jsonb language plpgsql security definer stable set search_path = '' as $$
declare me uuid := auth.uid(); pid uuid; em text; d jsonb; nm text;
begin
  if me is null then return null; end if;
  select p.partner_id into pid from public.np_partners p where p.user_id = me;
  if pid is null then return null; end if;
  select u.email into em from auth.users u where u.id = pid;
  select pd.data into d from public.np_ponds pd where pd.user_id = pid;
  nm := nullif(trim(coalesce(d->'fam'->>'a', '')), '');
  if nm is null or nm = 'Me' then nm := split_part(coalesce(em, 'Partner'), '@', 1); end if;
  return jsonb_build_object(
    'name', nm,
    'email', em,
    'ops', coalesce((
      select jsonb_agg(jsonb_build_object('n', x->>'name', 'l', coalesce((x->>'liked')::boolean, false),
                                          'k', coalesce((x->>'kept')::boolean, false), 'v', x->'votes'->>'a'))
        from jsonb_array_elements(coalesce(d->'names', '[]'::jsonb)) x
       where coalesce((x->>'liked')::boolean, false) or coalesce((x->>'kept')::boolean, false)
          or coalesce(x->'votes'->>'a', '') <> ''), '[]'::jsonb),
    'removed', coalesce(d->'removed', '[]'::jsonb));
end $$;

create or replace function public.np_partner_unlink()
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return; end if;
  delete from public.np_partners where user_id = me or partner_id = me;
  delete from public.np_invites where inviter = me;
end $$;

revoke all on function public.np_partner_invite()       from public, anon;
revoke all on function public.np_partner_accept(text)   from public, anon;
revoke all on function public.np_partner_status()       from public, anon;
revoke all on function public.np_partner_unlink()       from public, anon;
grant execute on function public.np_partner_invite()     to authenticated;
grant execute on function public.np_partner_accept(text) to authenticated;
grant execute on function public.np_partner_status()     to authenticated;
grant execute on function public.np_partner_unlink()     to authenticated;

-- Name Pond: "Trending in the pond" (run once in the Supabase dashboard SQL Editor)
-- Returns the names most liked or kept in the last 7 days by devices that opted in to anonymous usage sharing.
-- Privacy: a name only appears once at least 3 different devices picked it, and the list stays empty
-- until at least 25 devices have liked or kept something that week. No IDs or other details are returned.
create or replace function public.np_trending()
returns table(name text, cat text, families int)
language sql
stable
security definer
set search_path = public
as $$
  with recent as (
    select e.anon_id, e.name, e.cat
    from np_events e
    where e.type in ('name_like', 'name_keep')
      and e.name is not null
      and e.ts > now() - interval '7 days'
  ),
  total as (select count(distinct anon_id) as n from recent),
  ranked as (
    select initcap(lower(r.name)) as name, max(r.cat) as cat, count(distinct r.anon_id)::int as families
    from recent r
    group by lower(r.name), initcap(lower(r.name))
  )
  select ranked.name, ranked.cat, ranked.families
  from ranked, total
  where total.n >= 25 and ranked.families >= 3
  order by ranked.families desc, ranked.name
  limit 30;
$$;

revoke all on function public.np_trending() from public;
grant execute on function public.np_trending() to anon, authenticated;
