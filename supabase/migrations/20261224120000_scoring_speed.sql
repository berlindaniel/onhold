/*
 * Scoring keeps its speed on a busy day. Same rules and results as before: only how networks are counted changes.
 */
create or replace function public.score_reports(max integer default 5000) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  t      intake.thresholds;
  today  date := (now() at time zone 'utc')::date;
  done   integer;
begin
  if not pg_try_advisory_xact_lock(hashtext('onhold.score_reports')) then
    return 0;
  end if;
  select * into t from intake.thresholds;

  drop table if exists batch;
  create temp table batch on commit drop as
    select r.id, r.created_at, r.company, r.received_on, r.extreme, r.comment_hash, r.channel, r.minutes_to_human,
      abs(r.rating_overall - (r.rating_access + r.rating_speed + r.rating_resolution) / 3.0) >= 2 as mismatch
    from public.reports r
    where r.status = 'pending' and r.scored_at is null
    order by r.created_at limit score_reports.max;
  -- Without this the planner takes the table for empty and repeats whole subqueries for every row.
  analyze batch;

  insert into intake.day_counts as d (company, day, reports, low, high)
  select company, received_on, count(*), count(*) filter (where extreme = 1), count(*) filter (where extreme = 5)
  from batch group by company, received_on
  on conflict (company, day) do update set reports = d.reports + excluded.reports, low = d.low + excluded.low, high = d.high + excluded.high;

  -- Reports from one network on a company in a day. A table with an index, not a step of the query below: there the
  -- planner expects a row or two and compares every report of the batch with every network.
  drop table if exists nets;
  create temp table nets on commit drop as
  select b.company, b.received_on, s.network, count(*) as n
  from (select distinct b.company, b.received_on, s.network from batch b join intake.senders s on s.report_id = b.id) k
  join intake.senders s on s.network = k.network
  join public.reports b on b.id = s.report_id and b.company = k.company and b.received_on = k.received_on
  group by b.company, b.received_on, s.network;
  create index on nets (network, company, received_on);
  analyze nets;

  with days as materialized (
    select k.company, k.received_on,
      today_.reports as today_n,
      week.reports as week_n, week.low as week_low, week.high as week_high,
      coalesce(before_.published, 0) / 28.0 as usual,
      month.reports as month_n, coalesce(prior.published, 0) as prior_month
    from (select distinct company, received_on from batch) k
    join intake.day_counts today_ on today_.company = k.company and today_.day = k.received_on
    cross join lateral (
      select sum(c.reports) as reports, sum(c.low) as low, sum(c.high) as high
      from intake.day_counts c where c.company = k.company and c.day between k.received_on - 6 and k.received_on) week
    cross join lateral (
      select sum(c.published) as published
      from intake.day_counts c where c.company = k.company and c.day between k.received_on - 28 and k.received_on - 1) before_
    cross join lateral (
      select sum(c.reports) as reports
      from intake.day_counts c where c.company = k.company and c.day between k.received_on - 27 and k.received_on) month
    cross join lateral (
      select sum(c.published) as published
      from intake.day_counts c where c.company = k.company and c.day between k.received_on - 55 and k.received_on - 28) prior
  ),
  found as (
    select b.id, b.created_at, array_remove(array[
      case when d.today_n >= greatest(t.burst_min, t.burst_factor * d.usual) then 'burst' end,
      case when d.month_n >= greatest(t.rising_min, t.rising_factor * d.prior_month) then 'rising volume' end,
      case when n.n >= greatest(t.network_min, t.network_share * d.today_n) then 'shared network' end,
      case when (b.extreme = 1 and d.week_low >= greatest(t.extreme_min, t.extreme_share * d.week_n))
             or (b.extreme = 5 and d.week_high >= greatest(t.extreme_min, t.extreme_share * d.week_n))
        then 'identical extreme scores' end,
      case when b.comment_hash is not null and (
          exists (select 1 from public.reports o where o.comment_hash = b.comment_hash and o.id <> b.id and o.received_on >= today - 90)
          or exists (
            select 1 from intake.bands mine join intake.bands other on other.band = mine.band and other.received_on >= today - 90
            where mine.report_id = b.id and other.report_id <> b.id))
        then 'copied comment' end,
      case when b.mismatch then 'scores do not match' end,
      case when b.minutes_to_human >= 240 or (b.minutes_to_human = 0 and b.channel = 'phone') then 'unusual wait' end,
      case when s.disposable then 'disposable email' end,
      case when s.alias then 'alias email' end,
      case when s.listed_company then 'listed company email' end,
      case when s.domain_key is not null and (
          select count(distinct o.person) from intake.senders o join public.reports p on p.id = o.report_id
          where o.domain_key = s.domain_key and p.company = b.company) >= t.domain_min
        then 'shared email domain' end,
      case when s.person is not null and exists (
          select 1 from intake.senders o join public.reports p on p.id = o.report_id
          where o.person = s.person and p.status = 'rejected' and not o.is_repeat)
        then 'earlier report rejected' end
    ], null) as flags
    from batch b
    join days d on d.company = b.company and d.received_on = b.received_on
    left join intake.senders s on s.report_id = b.id
    left join nets n on n.company = b.company and n.received_on = b.received_on and n.network = s.network
  ),
  scored as (
    update public.reports r
    set flags = f.flags, scored_at = now(), status = case when f.flags && t.holds then 'held' else 'published' end
    from found f where r.id = f.id and r.created_at = f.created_at and r.status = 'pending'
    returning r.company, r.received_on, r.status
  ),
  counted as (
    update intake.day_counts d set published = d.published + s.n
    from (select company, received_on, count(*) as n from scored where status = 'published' group by company, received_on) s
    where d.company = s.company and d.day = s.received_on
  )
  select count(*) into done from scored;
  return done;
end $$;
