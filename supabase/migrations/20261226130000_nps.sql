/*
 * NPS: how likely people are to recommend a company, from 0 to 10. Only answers count: reports sent before the question
 * existed have none. It is the share of 9s and 10s less the share of 0s to 6s, from -100 to 100.
 * Additions only, so the site and the Workers of the version before keep working.
 */

alter table public.reports add column recommend smallint check (recommend between 0 and 10);
alter table intake.day_stats add column asked numeric not null default 0;                        -- weight of the reports with an answer
alter table intake.day_stats add column promoters_less_detractors numeric not null default 0;    -- weight of 9 and 10, less that of 0 to 6
alter table public.company_snapshots add column nps numeric(4, 1) check (nps between -100 and 100);

/* ---------- intake: as before, and keeps the answer ---------- */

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
  if rid is null or at_ is null or coalesce(item ->> 'address', '') = '' then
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
    rating_people, rating_automation, recommend, comment_public, comment_state, comment_hash,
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
    (r ->> 'recommend')::smallint,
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

/* ---------- figures: as before, and NPS ---------- */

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
    coalesce(max(waits.k), 0), coalesce((array_agg(waits.waits))[1], '{}'),
    scale * count(recommend), scale * (count(*) filter (where recommend >= 9) - count(*) filter (where recommend <= 6))
  from r left join waits on waits.contacted_on = r.contacted_on
  group by r.contacted_on;
end $$;

-- Report figures for the 30 days ending on `until`. Keep in step with windowStats() in src/lib/trend.ts.
-- A figure needs 10 weighted reports, received on 7 different days. NPS needs as many answers.
drop function intake.window_stats(text, date);
create function intake.window_stats(slug text, until date) returns table (
  reports integer, wait_minutes numeric, quality numeric, agent_share numeric, agent_rate numeric, resolved_rate numeric, nps numeric
)
language sql stable set search_path = '' as $$
  with r as (
    select * from intake.day_stats d
    where d.company = slug and d.contacted_on between until - 29 and until and d.received_on <= until
  ),
  t as (
    select coalesce(sum(n), 0)::integer as n, sum(w) as w, sum(overall) as overall, sum(ai) as ai, sum(human) as human,
      sum(resolved) as resolved, coalesce(sum(wait_n), 0) as waits,
      coalesce(sum(w), 0) >= 10 - 1e-9 and count(distinct received_on) >= 7 as enough,
      sum(asked) as asked, sum(promoters_less_detractors) as net,
      coalesce(sum(asked), 0) >= 10 - 1e-9 and count(distinct received_on) filter (where asked > 0) >= 7 as enough_asked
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
    case when t.enough then 100 * t.resolved / t.w end,
    case when t.enough_asked then 100 * t.net / t.asked end
  from t
$$;
revoke all on function intake.window_stats(text, date) from public, anon, authenticated;

-- Corrects earlier snapshots, so it names every figure above.
create or replace function public.refresh_stats(max integer default 500) returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  today  date := (now() at time zone 'utc')::date;
  d      record;
  done   text[] := '{}';
begin
  perform pg_advisory_xact_lock(hashtext('onhold.refresh_stats'));
  for d in
    with taken as (
      delete from intake.dirty where (company, day, correct) in (select company, day, correct from intake.dirty order by day limit refresh_stats.max)
      returning *
    )
    select company, day, bool_or(correct) as correct from taken group by company, day order by day
  loop
    perform intake.recompute(d.company, d.day);
    done := done || d.company;
    -- Snapshots record what was known then. Only a report that turned out not to belong changes an earlier one.
    if d.correct then
      update public.company_snapshots s
      set (reports, wait_minutes, quality, agent_share, agent_rate, resolved_rate, nps) = (select w.* from intake.window_stats(s.company, s.day) w)
      where s.company = d.company and s.day >= d.day and s.day < today;
    end if;
  end loop;
  return array(select distinct unnest(done));
end $$;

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
    (company, day, taken_at, scoring_version, availability, automation_first, staffed_hours, reports, wait_minutes, quality, agent_share, agent_rate, resolved_rate, nps)
  select
    f ->> 'company', today, now(), (f ->> 'scoring_version')::smallint,
    (f ->> 'availability')::smallint, (f ->> 'automation_first')::smallint, (f ->> 'staffed_hours')::numeric, w.*
  from jsonb_array_elements(facts) f
  cross join lateral intake.window_stats(f ->> 'company', today) w
  on conflict (company, day) do update set
    taken_at = excluded.taken_at, scoring_version = excluded.scoring_version,
    availability = excluded.availability, automation_first = excluded.automation_first, staffed_hours = excluded.staffed_hours,
    reports = excluded.reports, wait_minutes = excluded.wait_minutes, quality = excluded.quality,
    agent_share = excluded.agent_share, agent_rate = excluded.agent_rate, resolved_rate = excluded.resolved_rate, nps = excluded.nps;
  get diagnostics taken = row_count;
  return taken;
end $$;

/* ---------- data products: as before, and the answer ---------- */

create or replace view public.report_features with (security_invoker = true) as
select
  r.id, r.schema_version, r.company, c.industry,
  r.contacted_on, extract(isodow from r.contacted_on)::smallint as weekday, r.contacted_hour,
  r.request, r.channel, r.ai_share, r.reached_human, r.reached_by, r.contacts,
  s.day as prior_day, s.availability as prior_availability, s.automation_first as prior_automation_first,
  s.staffed_hours as prior_staffed_hours, s.reports as prior_reports, s.wait_minutes as prior_wait_minutes,
  s.quality as prior_quality, s.agent_rate as prior_agent_rate, s.resolved_rate as prior_resolved_rate,
  r.outcome, (r.outcome = 'resolved') as resolved, r.minutes_to_human, r.total_minutes, r.cost_usd,
  r.rating_overall, r.rating_access, r.rating_speed, r.rating_resolution, r.rating_people, r.rating_automation, r.recommend
from public.reports r
join public.companies c on c.slug = r.company
left join lateral (
  select * from public.company_snapshots s
  where s.company = r.company and s.day < r.contacted_on
  order by s.day desc limit 1
) s on true
where r.status = 'published';

create or replace view export.report_base as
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
  s.quality::float8 as prior_quality, s.agent_rate::float8 as prior_agent_rate, s.resolved_rate::float8 as prior_resolved_rate,
  r.recommend::integer as recommend
from public.reports r
join export.rows x on x.report_id = r.id
join public.companies c on c.slug = r.company
left join lateral (
  select * from public.company_snapshots s
  where s.company = r.company and s.day < date_trunc('week', r.contacted_on)::date
  order by s.day desc limit 1
) s on true
where r.status = 'published' and (r.consent_model or r.consent_commercial);
