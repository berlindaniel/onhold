/*
 * One kind of report, and an archive.
 *
 *   - No email, no confirmation, no tiers: a report that passes the bot test and the fake report checks counts like any
 *     other. The daily cap, the held flags and the score minimum are what keep one person from making a score.
 *   - Reports leave the database 90 days after they arrive, as JSON lines in private storage, so that its size follows
 *     traffic and not age. Rollups stay. The delete code carries the day a report arrived, which is how a report is found
 *     and removed after that.
 */

/* ---------- email and tiers go ---------- */

drop function public.confirm_report(text);
drop function public.decline_report(text);
drop function public.unmail(uuid[]);
drop function public.ingest_batch(jsonb, jsonb);
drop function public.review_queue(uuid[], integer);
drop view public.report_features;
drop view export.company_day;
drop view export.report_base;
drop trigger reports_dirty on public.reports;

drop table intake.mail_counts;
drop table intake.blocked;
alter table intake.limits drop column per_person_day, drop column mail_hour, drop column mail_day;
alter table intake.senders drop column person, drop column token_hash, drop column domain_key, drop column disposable, drop column alias,
  drop column listed_company, drop column is_repeat, drop column mailed_at, drop column confirmed_at;
alter table intake.day_stats drop column n1, drop column w1;
alter table public.companies drop column staff_domains;
alter table public.reports drop column tier;

alter table intake.thresholds drop column domain_min;
alter table intake.thresholds alter column holds set default array['burst', 'rising volume', 'copied comment', 'shared network', 'identical extreme scores'];
update intake.thresholds set holds = default;

create trigger reports_dirty after insert or delete or update of status, received_on, company on public.reports
  for each row execute function intake.mark_dirty();

/* ---------- finding a report by its delete code ---------- */

alter table intake.receipts add column day date;
update intake.receipts c set day = r.received_on from public.reports r where r.id = c.report_id;
delete from intake.receipts where day is null;
alter table intake.receipts alter column day set not null;
drop index intake.receipts_hash;
create index receipts_day_hash on intake.receipts (day, delete_hash);

-- Codes for reports that have already left the database. The jobs Worker takes them out of the archive.
create table intake.late_deletions (
  day         date not null,
  delete_hash text not null,
  at          timestamptz not null default now(),
  primary key (day, delete_hash)
);
alter table intake.late_deletions enable row level security;

/* ---------- intake ---------- */

-- One queue message. `item`: {id, created_at, address, report: {...columns, comment, comment_public, comment_state,
-- comment_hash, comment_bands}, delete_hash, consent: {version, model, commercial}}. Raises on a bad row.
create or replace function intake.ingest_one(item jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r        jsonb := item -> 'report';
  rid      uuid := (item ->> 'id')::uuid;
  at_      timestamptz := least((item ->> 'created_at')::timestamptz, now());
  day_     date := (least((item ->> 'created_at')::timestamptz, now()) at time zone 'utc')::date;
  net      text;
  reached  boolean;
  share    smallint;
begin
  insert into intake.ids (id) values (rid) on conflict do nothing;
  if not found then
    return;                                                  -- already taken in
  end if;
  if rid is null or at_ is null or coalesce(item ->> 'address', '') = '' or coalesce(item ->> 'delete_hash', '') = '' then
    raise exception 'Sender missing' using errcode = 'PT400';
  end if;

  select encode(sha256(convert_to((item ->> 'address') || t.salt, 'utf8')), 'hex') into net from intake.salts t where t.day = day_;
  if (select count(*) from intake.senders o where o.network = net and o.sent_at > at_ - interval '1 hour')
     >= (select per_address_hour from intake.limits) then
    insert into intake.rejects (id, reason) values (rid, 'address limit');
    return;
  end if;

  if (r ->> 'contacted_on')::date not between day_ - 365 and day_ + 1 then
    raise exception 'Date outside last 365 days' using errcode = 'PT400';
  end if;
  reached := (r ->> 'reached_human')::boolean;
  share := (r ->> 'ai_share')::smallint;

  insert into public.reports (
    id, created_at, company, received_on, contacted_on, contacted_hour, request, channel, ai_share, reached_human, minutes_to_human,
    reached_by, outcome, contacts, total_minutes, cost_usd, rating_overall, rating_access, rating_speed, rating_resolution,
    rating_people, rating_automation, comment_public, comment_state, comment_hash,
    consent_version, consent_model, consent_commercial
  ) values (
    rid, at_, r ->> 'company', day_, (r ->> 'contacted_on')::date, (r ->> 'contacted_hour')::smallint, r ->> 'request', r ->> 'channel',
    share, reached,
    case when reached then (r ->> 'minutes_to_human')::numeric end,
    case when reached then r ->> 'reached_by' end,
    r ->> 'outcome', (r ->> 'contacts')::smallint, (r ->> 'total_minutes')::integer, (r ->> 'cost_usd')::numeric,
    (r ->> 'rating_overall')::smallint, (r ->> 'rating_access')::smallint, (r ->> 'rating_speed')::smallint, (r ->> 'rating_resolution')::smallint,
    case when reached then (r ->> 'rating_people')::smallint end,
    case when share > 0 then (r ->> 'rating_automation')::smallint end,
    r ->> 'comment_public', coalesce(r ->> 'comment_state', 'none'), r ->> 'comment_hash',
    (item -> 'consent' ->> 'version')::smallint,
    coalesce((item -> 'consent' ->> 'model')::boolean, false), coalesce((item -> 'consent' ->> 'commercial')::boolean, false)
  );

  if r ->> 'comment' is not null then
    insert into intake.comments (report_id, comment) values (rid, r ->> 'comment');
  end if;
  if jsonb_typeof(r -> 'comment_bands') = 'array' then
    insert into intake.bands (band, received_on, report_id) select b, day_, rid from jsonb_array_elements_text(r -> 'comment_bands') b;
  end if;
  insert into intake.receipts (report_id, day, delete_hash) values (rid, day_, item ->> 'delete_hash');
  insert into intake.senders (report_id, network, sent_at) values (rid, net, at_);
end $$;

-- A batch from the queue.
create function public.ingest_batch(items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
begin
  insert into intake.salts (day)
  select distinct (least((i ->> 'created_at')::timestamptz, now()) at time zone 'utc')::date from jsonb_array_elements(items) i
  on conflict do nothing;

  -- The whole batch in one go. Only if a row is bad is it done again row by row, to set that one aside.
  begin
    for item in select * from jsonb_array_elements(items) loop
      perform intake.ingest_one(item);
    end loop;
  exception when data_exception or integrity_constraint_violation or sqlstate 'PT400' then
    for item in select * from jsonb_array_elements(items) loop
      begin
        perform intake.ingest_one(item);
      exception when data_exception or integrity_constraint_violation or sqlstate 'PT400' then
        insert into intake.ids (id) values ((item ->> 'id')::uuid) on conflict do nothing;
        insert into intake.rejects (id, reason) values ((item ->> 'id')::uuid, left(sqlerrm, 200));
      end;
    end loop;
  end;
end $$;

/* ---------- deletion by the reporter ---------- */

drop function public.delete_report(text);
-- `code` is the day the report arrived and the secret shown once after sending: 20261224-<64 hex digits>.
-- 'deleted', or 'scheduled' when the report is old enough to be in the archive. The archive cannot be searched here, so
-- a wrong code for an old day also answers 'scheduled'.
create function public.delete_report(code text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  day_  date;
  hash  text;
  ids   uuid[];
  rid   uuid;
begin
  if code is null or code !~ '^\d{8}-[0-9a-f]{64}$' then
    raise exception 'Code not valid' using errcode = 'PT404';
  end if;
  begin
    day_ := to_date(left(code, 8), 'YYYYMMDD');
  exception when data_exception then
    raise exception 'Code not valid' using errcode = 'PT404';
  end;
  hash := encode(sha256(convert_to(substr(code, 10), 'utf8')), 'hex');

  -- Taken out first: if the report is being archived right now, this waits and then finds nothing.
  with gone as (delete from intake.receipts where day = day_ and delete_hash = hash returning report_id)
  select array_agg(report_id) into ids from gone;
  if ids is not null then
    foreach rid in array ids loop
      perform intake.erase(rid);
    end loop;
    return 'deleted';
  end if;

  if not exists (select 1 from export.archived a where a.day = day_) then
    raise exception 'Code not valid' using errcode = 'PT404';
  end if;
  if (select count(*) from intake.late_deletions) >= 10000 then
    raise exception 'Too many waiting' using errcode = 'PT503';
  end if;
  insert into intake.late_deletions (day, delete_hash) values (day_, hash) on conflict do nothing;
  return 'scheduled';
end $$;

/* ---------- scoring ---------- */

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
      case when b.minutes_to_human >= 240 or (b.minutes_to_human = 0 and b.channel = 'phone') then 'unusual wait' end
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

/* ---------- figures ---------- */

-- Rebuilds one company's rollup for the reports received on one day. Every report weighs 1, and a day weighs at most
-- max(5, 3 x the median day of the 28 before it). Keep in step with dayWeights() in src/lib/scoring.ts.
create or replace function intake.recompute(slug text, day_ date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  total  integer;
  cap    numeric;
  scale  numeric;
begin
  -- Older reports have left the database. Their rollup is all there is, and is final.
  if day_ < (now() at time zone 'utc')::date - 90 then
    return;
  end if;
  delete from intake.day_stats where company = slug and received_on = day_;
  delete from intake.day_weights where company = slug and received_on = day_;
  select count(*) into total from public.reports where company = slug and received_on = day_ and status = 'published';
  if total = 0 then
    return;
  end if;
  cap := greatest(5, 3 * (
    select percentile_cont(0.5) within group (order by coalesce(w.raw, 0))
    from generate_series(1, 28) back
    left join intake.day_weights w on w.company = slug and w.received_on = day_ - back)::numeric);
  scale := least(1, cap / total);
  insert into intake.day_weights values (slug, day_, total);

  insert into intake.day_stats
  with r as (
    select * from public.reports p where p.company = slug and p.received_on = day_ and p.status = 'published'
  ),
  waits as (
    select contacted_on, jsonb_object_agg(minutes_to_human::text, scale * k) as waits, sum(k)::integer as k
    from (select contacted_on, minutes_to_human, count(*) as k from r where minutes_to_human is not null group by contacted_on, minutes_to_human) m
    group by contacted_on
  )
  select slug, r.contacted_on, day_, count(*), scale * count(*), scale * sum(rating_overall), scale * sum(ai_share),
    scale * count(*) filter (where reached_human), scale * count(*) filter (where outcome = 'resolved'),
    coalesce(max(waits.k), 0), coalesce((array_agg(waits.waits))[1], '{}')
  from r left join waits on waits.contacted_on = r.contacted_on
  group by r.contacted_on;
end $$;

-- Report figures for the 30 days ending on `until`. Keep in step with windowStats() in src/lib/trend.ts.
-- A figure needs 10 weighted reports, received on 7 different days.
create or replace function intake.window_stats(slug text, until date) returns table (
  reports integer, wait_minutes numeric, quality numeric, agent_share numeric, agent_rate numeric, resolved_rate numeric
)
language sql stable set search_path = '' as $$
  with r as (
    select * from intake.day_stats d
    where d.company = slug and d.contacted_on between until - 29 and until and d.received_on <= until
  ),
  t as (
    select coalesce(sum(n), 0)::integer as n, sum(w) as w, sum(overall) as overall, sum(ai) as ai, sum(human) as human,
      sum(resolved) as resolved, coalesce(sum(wait_n), 0) as waits,
      coalesce(sum(w), 0) >= 10 - 1e-9 and count(distinct received_on) >= 7 as enough
    from r
  ),
  o as (
    select v, sum(w) over (order by v) as upto, sum(w) over () / 2 as half
    from (select e.key::numeric as v, sum(e.value::numeric) as w from r, jsonb_each_text(r.waits) e group by 1) m
  )
  select t.n,
    case when t.enough and t.waits >= 3 then (select (min(v) filter (where upto >= half - 1e-9) + min(v) filter (where upto > half + 1e-9)) / 2 from o) end,
    case when t.enough then t.overall / t.w end,
    case when t.enough then 100 - t.ai / t.w end,
    case when t.enough then 100 * t.human / t.w end,
    case when t.enough then 100 * t.resolved / t.w end
  from t
$$;

create or replace function public.live_figures(slugs text[] default null, recent integer default 50) returns table (company text, body jsonb)
language sql stable security definer set search_path = '' as $$
  select c.slug, jsonb_build_object(
    'slug', c.slug, 'name', c.name, 'industry', c.industry,
    'generatedAt', now(),
    'window', (select to_jsonb(w) from intake.window_stats(c.slug, (now() at time zone 'utc')::date) w),
    'recent', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select r.id, r.contacted_on, r.request, r.channel, r.outcome, r.reached_human, r.minutes_to_human, r.ai_share,
          r.rating_overall, r.comment_public as comment
        from public.reports r
        where r.company = c.slug and r.status = 'published'
        order by r.received_on desc, r.created_at desc limit least(live_figures.recent, 200)
      ) x), '[]'::jsonb),
    'worked', coalesce((select k.body from intake.worked k where k.company = c.slug), '[]'::jsonb))
  from public.companies c
  where live_figures.slugs is null or c.slug = any (live_figures.slugs)
$$;

create or replace function intake.refresh_worked() returns void
language sql security definer set search_path = '' as $$
  insert into intake.worked as k (company, body)
  select company, jsonb_agg(to_jsonb(g) - 'company' order by g.reports desc)
  from (
    select company, request, channel, reached_by, count(*) as reports,
      round(100 * avg((outcome = 'resolved')::integer), 1) as resolved_rate,
      round(percentile_cont(0.5) within group (order by minutes_to_human)::numeric, 1) as wait_minutes
    from public.reports
    where status = 'published' and received_on >= (now() at time zone 'utc')::date - 90
    group by company, request, channel, reached_by
    having count(*) >= 10
  ) g
  group by company
  on conflict (company) do update set body = excluded.body, at = now()
$$;

create or replace function public.take_snapshot(facts jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  today  date := (now() at time zone 'utc')::date;
  taken  integer;
begin
  perform public.maintain();
  perform public.refresh_stats(100000);

  insert into public.companies as c (slug, name, industry)
  select f ->> 'company', f ->> 'name', f ->> 'industry'
  from jsonb_array_elements(facts) f
  on conflict (slug) do update set name = excluded.name, industry = excluded.industry;

  insert into public.company_snapshots
    (company, day, taken_at, scoring_version, availability, automation_first, staffed_hours, reports, wait_minutes, quality, agent_share, agent_rate, resolved_rate)
  select
    f ->> 'company', today, now(), (f ->> 'scoring_version')::smallint,
    (f ->> 'availability')::smallint, (f ->> 'automation_first')::smallint, (f ->> 'staffed_hours')::numeric, w.*
  from jsonb_array_elements(facts) f
  cross join lateral intake.window_stats(f ->> 'company', today) w
  on conflict (company, day) do update set
    taken_at = excluded.taken_at, scoring_version = excluded.scoring_version,
    availability = excluded.availability, automation_first = excluded.automation_first, staffed_hours = excluded.staffed_hours,
    reports = excluded.reports, wait_minutes = excluded.wait_minutes, quality = excluded.quality,
    agent_share = excluded.agent_share, agent_rate = excluded.agent_rate, resolved_rate = excluded.resolved_rate;
  get diagnostics taken = row_count;
  return taken;
end $$;

/* ---------- review ---------- */

-- Held reports and held comments, oldest first, with everything that moves a score.
create function public.review_queue(ids uuid[] default null, max integer default 100) returns table (
  id uuid, company text, status text, contacted_on date, received_on date, request text, channel text, outcome text,
  reached_human boolean, minutes_to_human numeric, ai_share smallint, contacts smallint, total_minutes integer, cost_usd numeric,
  ratings smallint[], comment text, comment_state text, flags text[]
)
language sql stable security definer set search_path = '' as $$
  select r.id, r.company, r.status, r.contacted_on, r.received_on, r.request, r.channel, r.outcome,
    r.reached_human, r.minutes_to_human, r.ai_share, r.contacts, r.total_minutes, r.cost_usd,
    array[r.rating_overall, r.rating_access, r.rating_speed, r.rating_resolution, r.rating_people, r.rating_automation],
    c.comment, r.comment_state, r.flags
  from public.reports r left join intake.comments c on c.report_id = r.id
  where (r.status = 'held' or (r.comment_state = 'held' and r.status <> 'rejected'))
    and (review_queue.ids is null or r.id = any (review_queue.ids))
  order by r.created_at, r.id limit least(review_queue.max, 500)
$$;

create or replace function public.review_summary() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'held', (select count(*) from public.reports where status = 'held'),
    'held_comments', (select count(*) from public.reports where comment_state = 'held' and status <> 'rejected'),
    'refused_day', (select count(*) from intake.rejects where at > now() - interval '1 day'),
    'clusters', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.held desc) from (
        select r.company, f as flag, count(*) as held, round(avg(r.rating_overall), 1) as quality
        from public.reports r, unnest(r.flags) f where r.status = 'held'
        group by r.company, f
      ) c), '[]'::jsonb)
  )
$$;

/* ---------- data products ---------- */

create view public.report_features with (security_invoker = true) as
select
  r.id, r.schema_version, r.company, c.industry,
  r.contacted_on, extract(isodow from r.contacted_on)::smallint as weekday, r.contacted_hour,
  r.request, r.channel, r.ai_share, r.reached_human, r.reached_by, r.contacts,
  s.day as prior_day, s.availability as prior_availability, s.automation_first as prior_automation_first,
  s.staffed_hours as prior_staffed_hours, s.reports as prior_reports, s.wait_minutes as prior_wait_minutes,
  s.quality as prior_quality, s.agent_rate as prior_agent_rate, s.resolved_rate as prior_resolved_rate,
  r.outcome, (r.outcome = 'resolved') as resolved, r.minutes_to_human, r.total_minutes, r.cost_usd,
  r.rating_overall, r.rating_access, r.rating_speed, r.rating_resolution, r.rating_people, r.rating_automation
from public.reports r
join public.companies c on c.slug = r.company
left join lateral (
  select * from public.company_snapshots s
  where s.company = r.company and s.day < r.contacted_on
  order by s.day desc limit 1
) s on true
where r.status = 'published';

-- Totals per company and day of contact, from the rollups, so they reach back further than the reports themselves and
-- weigh each report as the site does. A day with fewer than 20 is left out.
create view export.company_day as
select s.company, c.industry, s.contacted_on as day, sum(s.n)::integer as reports,
  round(100 * sum(s.resolved) / sum(s.w), 1)::float8 as resolved_rate,
  round(100 * sum(s.human) / sum(s.w), 1)::float8 as human_rate,
  round(sum(s.ai) / sum(s.w), 1)::float8 as ai_share,
  (select (min(v) filter (where upto >= half - 1e-9) + min(v) filter (where upto > half + 1e-9)) / 2 from (
    select v, sum(w) over (order by v) as upto, sum(w) over () / 2 as half
    from (select e.key::numeric as v, sum(e.value::numeric) as w from intake.day_stats d, jsonb_each_text(d.waits) e
          where d.company = s.company and d.contacted_on = s.contacted_on group by 1) m
  ) o)::float8 as median_wait_minutes,
  round(sum(s.overall) / sum(s.w), 2)::float8 as rating_overall
from intake.day_stats s
join public.companies c on c.slug = s.company
group by s.company, c.industry, s.contacted_on
having sum(s.n) >= 20;

-- One report a row, for reporters who agreed to one use or the other. The job takes each dataset by its own column.
create view export.report_base as
select
  x.export_id as id, r.schema_version::integer as schema_version, r.company, c.industry,
  date_trunc('week', r.contacted_on)::date as week, export.day_part(r.contacted_hour) as day_part,
  r.request, r.channel, r.ai_share::integer as ai_share, r.reached_human, r.reached_by, r.contacts::integer as contacts,
  r.outcome, round(r.minutes_to_human)::integer as minutes_to_human, r.total_minutes, export.cost_band(r.cost_usd) as cost_band,
  r.rating_overall::integer as rating_overall, r.rating_access::integer as rating_access, r.rating_speed::integer as rating_speed,
  r.rating_resolution::integer as rating_resolution, r.rating_people::integer as rating_people, r.rating_automation::integer as rating_automation,
  case when r.comment_state = 'clean' then r.comment_public end as comment,
  r.consent_version::integer as consent_version, r.consent_model, r.consent_commercial,
  -- Split by time, so that a model is never tested on days older than those it learned from.
  case when r.contacted_on >= current_date - 30 then 'test' when r.contacted_on >= current_date - 60 then 'validation' else 'train' end as split,
  -- What was known about the company before the week of the contact began.
  s.availability::float8 as prior_availability, s.automation_first::float8 as prior_automation_first,
  s.staffed_hours::float8 as prior_staffed_hours, s.reports::integer as prior_reports, s.wait_minutes::float8 as prior_wait_minutes,
  s.quality::float8 as prior_quality, s.agent_rate::float8 as prior_agent_rate, s.resolved_rate::float8 as prior_resolved_rate
from public.reports r
join export.rows x on x.report_id = r.id
join public.companies c on c.slug = r.company
left join lateral (
  select * from public.company_snapshots s
  where s.company = r.company and s.day < date_trunc('week', r.contacted_on)::date
  order by s.day desc limit 1
) s on true
where r.status = 'published' and (r.consent_model or r.consent_commercial);

/* ---------- archive ---------- */

-- Days that have reports in the archive. A release that does not read the archive must not pass for a complete one.
-- A day is split into files by the first digits of the delete code's hash: more digits for a busier day.
create table export.archived (day date primary key, reports integer not null default 0, digits smallint not null);
alter table export.archived enable row level security;
create policy "export reads it" on export.archived for select to onhold_export using (true);

create or replace function intake.mark_dirty() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  was boolean := tg_op <> 'INSERT' and old.status = 'published';
  is_ boolean := tg_op <> 'DELETE' and new.status = 'published';
begin
  -- Leaving for the archive does not change a figure.
  if current_setting('onhold.archiving', true) = 'on' then
    return null;
  end if;
  if was then
    insert into intake.dirty values (old.company, old.received_on, not is_) on conflict do nothing;
  end if;
  if is_ then
    insert into intake.dirty values (new.company, new.received_on, false) on conflict do nothing;
  end if;
  return null;
end $$;

-- Takes the next lot of reports out of the database and returns them as lines of JSON: a day, or part of a busy one, up
-- to about 5,000. No row when there is none. The caller stores the lines before it commits. Reports still waiting for
-- a decision stay. `release` is the report as data releases show it, for reporters who agreed to one.
create function public.archive_lot() returns table (day date, part text, lines text)
language plpgsql security definer set search_path = '' set enable_seqscan = off as $$
declare
  today  date := (now() at time zone 'utc')::date;
  d      date;
  p      text;
  size   smallint;
  ids    uuid[];
begin
  select c.day, c.delete_hash into d, p
  from intake.receipts c join public.reports r on r.id = c.report_id
  where c.day < today - 90 and r.status in ('published', 'rejected') and r.comment_state <> 'held'
  order by c.day, c.delete_hash limit 1;
  if not found then
    return;
  end if;

  select a.digits into size from export.archived a where a.day = d;
  if not found then
    select case when count(*) <= 5000 then 0 when count(*) <= 80000 then 1 when count(*) <= 1280000 then 2 else 3 end into size
    from intake.receipts c where c.day = d;
    insert into export.archived (day, digits) values (d, size);
  end if;
  p := left(p, size);

  -- Every step from here looks reports up by key, one by one. As joins, the planner compares all with all whenever its
  -- statistics are behind, and a large lot takes minutes instead of seconds.
  -- The lock: a deletion by the reporter waits for this, or this for it.
  select array_agg(c.report_id) into ids from (
    select x.report_id from intake.receipts x where x.day = d and x.delete_hash >= p and x.delete_hash < p || 'g' for update) c;
  drop table if exists lot;
  create temp table lot on commit drop as
    select r.id, r.status = 'published' and (r.consent_model or r.consent_commercial) as agreed,
      (select c.delete_hash from intake.receipts c where c.report_id = r.id) as delete_hash,
      to_jsonb(r) - array['comment_hash', 'scored_at', 'reviewed_at', 'extreme'] as report
    from public.reports r
    where r.id = any (ids) and r.status in ('published', 'rejected') and r.comment_state <> 'held';
  ids := array(select l.id from lot l);

  insert into export.rows (report_id, first_release, last_release)
  select l.id, n.next, n.next from lot l, (select coalesce(max(r.id), 0) + 1 as next from export.releases r) n where l.agreed
  on conflict (report_id) do nothing;

  return query
  select d, coalesce(nullif(p, ''), 'all'), string_agg((l.report || jsonb_build_object(
      'delete_hash', l.delete_hash,
      'first_release', (select x.first_release from export.rows x where x.report_id = l.id and l.agreed),
      'release', (select to_jsonb(b) from export.report_base b
        where b.id = (select x.export_id from export.rows x where x.report_id = l.id and l.agreed))
    ))::text, E'\n')
  from lot l;

  update export.archived a set reports = a.reports + cardinality(ids) where a.day = d;
  perform set_config('onhold.archiving', 'on', true);
  delete from public.reports r where r.id = any (ids);
  perform set_config('onhold.archiving', 'off', true);
  delete from intake.receipts c where c.report_id = any (ids);
  delete from intake.senders c where c.report_id = any (ids);
  delete from intake.comments c where c.report_id = any (ids);
  delete from intake.bands c where c.report_id = any (ids);
  delete from export.rows c where c.report_id = any (ids);
end $$;

-- What to take out of the archive, by the file it is in.
create function public.late_deletions(max integer default 20) returns table (day date, part text, hashes text[])
language sql stable security definer set search_path = '' as $$
  select l.day, coalesce(nullif(left(l.delete_hash, a.digits), ''), 'all'), array_agg(l.delete_hash)
  from intake.late_deletions l join export.archived a on a.day = l.day
  group by 1, 2 order by min(l.at) limit late_deletions.max
$$;

-- They are out. `gone`: the lines removed, to record which releases held them.
create function public.late_deletions_done(day date, hashes text[], gone jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into intake.deletions (report_id) select (g ->> 'id')::uuid from jsonb_array_elements(gone) g on conflict do nothing;
  insert into export.rows (report_id, export_id, first_release, last_release)
  select (g ->> 'id')::uuid, (g -> 'release' ->> 'id')::uuid, (g ->> 'first_release')::bigint,
    greatest((g ->> 'first_release')::bigint, (select max(id) from export.releases))
  from jsonb_array_elements(gone) g where jsonb_typeof(g -> 'release') = 'object'
  on conflict do nothing;
  delete from intake.late_deletions l where l.day = late_deletions_done.day and l.delete_hash = any (hashes);
$$;

/* ---------- housekeeping ---------- */

create or replace function public.maintain() returns void
language plpgsql security definer set search_path = '' as $$
declare
  today  date := (now() at time zone 'utc')::date;
  part   record;
  used   boolean;
begin
  perform intake.ensure_partitions();
  delete from intake.senders where sent_at < now() - interval '90 days';
  delete from intake.comments c where c.at < now() - interval '90 days'
    and not exists (select 1 from public.reports r where r.id = c.report_id and r.comment_state = 'held');
  delete from intake.bands where received_on < today - 90;
  delete from intake.rejects where at < now() - interval '30 days';
  delete from intake.ids where at < now() - interval '30 days';          -- longer than the queue keeps a message
  delete from intake.salts where day < today - 3;
  delete from intake.day_counts where day < today - 120;
  -- A month whose reports have all been archived gives its disk back.
  for part in
    select c.relname as name from pg_catalog.pg_inherits i join pg_catalog.pg_class c on c.oid = i.inhrelid
    where i.inhparent = 'public.reports'::regclass and c.relname ~ '^reports_\d{4}_\d{2}$'
      and to_date(right(c.relname, 7), 'YYYY_MM') + interval '1 month' < today - 90
  loop
    execute format('select exists (select 1 from intake.%I)', part.name) into used;
    if not used then
      execute format('drop table intake.%I', part.name);
    end if;
  end loop;
  perform intake.refresh_worked();
end $$;

/* ---------- access ---------- */

revoke all on public.report_features from public, anon, authenticated;
grant select on public.report_features to service_role;
grant select on export.company_day, export.report_base, export.archived to onhold_export;

revoke all on function public.ingest_batch(jsonb), public.delete_report(text), public.review_queue(uuid[], integer), public.archive_lot(),
  public.late_deletions(integer), public.late_deletions_done(date, text[], jsonb) from public, anon, authenticated;
grant execute on function public.delete_report(text) to anon, authenticated, service_role;
grant execute on function public.review_queue(uuid[], integer) to service_role;
grant execute on function public.ingest_batch(jsonb), public.archive_lot(), public.late_deletions(integer),
  public.late_deletions_done(date, text[], jsonb) to onhold_worker, service_role;
