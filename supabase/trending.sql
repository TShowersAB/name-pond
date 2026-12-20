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
