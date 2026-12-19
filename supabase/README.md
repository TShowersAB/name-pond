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

Random anonymous device id, session start and active seconds, device type, OS, browser, screen bucket, language, time zone, country (from request headers, no IP stored), and events: name viewed, liked, unliked, kept, unkept, removed, voted (love, maybe, no), and which features were used. No last name, partner name, due date, notes or typed text is ever sent. People can turn sharing off, and doing so deletes their rows.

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
```
