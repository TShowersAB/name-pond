# Name Pond backend (Supabase): accounts and analytics

Both features are off by default. Analytics (opt-in) and accounts (email code sign-in, one saved pond per person) switch on when `NP_CFG0` in `index.html` has a Supabase URL and key, and each person opts in.

## Set up

1. Create a free project at supabase.com.
2. SQL Editor > New query > paste `schema.sql` > Run.
3. Project Settings > API: copy the **Project URL** and the **anon / publishable key** (it is designed to be public).
4. Follow the Authentication notes at the bottom of `schema.sql` (email provider on, code in the Magic Link email template, Site URL).
5. In `index.html`, set `var NP_CFG0={url:"https://YOURREF.supabase.co",key:"YOUR_ANON_KEY"};`, push to GitHub.

The browser can only call `np_track` and `np_forget`. The tables are locked, so only you can read them in the dashboard.

## What is stored

Random anonymous device id, session start and active seconds, device type, OS, browser, screen bucket, language, time zone, country (from request headers, no IP stored), and events: name viewed, liked, unliked, kept, unkept, removed, voted (love, maybe, no), which features were used, funnel milestones (visit, setup finished, first like, account saved, partner linked, return day 2 / day 7), the utm_source/medium/campaign/content tags of the link they arrived by, and short error reports (error type, file, line, sign-in step and status; never a message). No last name, partner name, due date, notes or typed text is ever sent. People can turn sharing off, and doing so deletes their rows.

## Handy queries (Table Editor > Views, or SQL Editor)

```sql
select * from reports.name_stats order by net_score desc limit 50;      -- most loved
select * from reports.name_stats order by removes desc limit 50;        -- most removed
select * from reports.name_daily where name = 'Olivia' order by day;    -- one name over time
select * from reports.daily_usage order by day desc;                    -- active devices, sessions, minutes
select * from reports.device_mix order by devices desc;
select * from reports.country_mix order by devices desc;
select * from reports.feature_usage order by uses desc;
select * from reports.retention order by cohort_week desc;
select * from reports.funnel;               -- devices per step, % of visits (opted-in people only)
select * from reports.funnel_by_source;     -- same funnel per utm_source / campaign / content (which TikTok video)
select * from reports.errors;               -- script errors grouped by type and spot
select * from reports.signin_failures;      -- failed sign-ins per day, step and status code
```

## Funnel + error catching (2026-12-21)
Run `funnel-errors.sql` once in the SQL Editor (safe to re-run). It updates `np_track` to accept `funnel` and `error` events and adds the `reports.funnel*`, `reports.errors` and `reports.signin_failures` views. Until you run it the app still works; the new events are simply ignored by the old function. Tag ad links like `https://name-pond.com/?utm_source=tiktok&utm_medium=social&utm_campaign=launch&utm_content=ad1`.

## Campaign step counter (optional)
`campaign-counts.sql` adds `np_count(src, cnt, stp)` and `reports.campaign_steps`: aggregate counts per utm_source/utm_content for landed, setup_done and first_keep. No IDs, no de-duplication, cells under 3 hidden. Run it by hand in the SQL Editor; until then the app's calls simply return 404 and nothing breaks.
