/*
 * Data products. The export login reads the views in this schema and nothing else. What a view does not select
 * cannot reach a release: no email, network, raw comment, report id or exact time is in any of them.
 */
create schema export;

create table export.releases (
  id       bigint generated always as identity primary key,
  built_at timestamptz not null default now(),
  manifest jsonb
);

-- A report's id in releases is random, and stays the same from one release to the next. A report is in the releases
-- first_release to last_release, which is how to tell a buyer which files to replace after a deletion.
create table export.rows (
  report_id     uuid primary key,
  export_id     uuid not null unique default gen_random_uuid(),
  first_release bigint not null,
  last_release  bigint not null
);

create function export.day_part(hour smallint) returns text language sql immutable set search_path = '' as $$
  select case when hour is null then null when hour < 6 then 'night' when hour < 12 then 'morning' when hour < 18 then 'afternoon' else 'evening' end
$$;

create function export.cost_band(usd numeric) returns text language sql immutable set search_path = '' as $$
  select case when usd is null then null when usd = 0 then '0' when usd < 25 then 'under 25' when usd < 100 then '25 to 99'
    when usd < 500 then '100 to 499' else '500 or more' end
$$;

-- Aggregates over confirmed reports. A day with fewer than 20 is left out.
create view export.company_day as
select r.company, c.industry, r.contacted_on as day, count(*)::integer as reports,
  round(100 * avg((r.outcome = 'resolved')::integer), 1)::float8 as resolved_rate,
  round(100 * avg(r.reached_human::integer), 1)::float8 as human_rate,
  round(avg(r.ai_share), 1)::float8 as ai_share,
  percentile_cont(0.5) within group (order by r.minutes_to_human::float8) as median_wait_minutes,
  round(avg(r.rating_overall), 2)::float8 as rating_overall
from public.reports r
join public.companies c on c.slug = r.company
where r.status = 'published' and r.tier >= 1
group by r.company, c.industry, r.contacted_on
having count(*) >= 20;

-- The curated, cited facts, as they stood between two times.
create view export.support_flows as
select company, from_at, until_at, hash as version, body from crawl.facts;

-- One report a row, for reporters who agreed to one use or the other. The job takes each dataset by its own column.
create view export.report_base as
select
  x.export_id as id, r.schema_version::integer as schema_version, r.company, c.industry, r.tier::integer as tier,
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

create function export.begin_release() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  release bigint;
begin
  insert into export.releases default values returning id into release;
  insert into export.rows as x (report_id, first_release, last_release)
  select r.id, release, release from public.reports r
  where r.status = 'published' and (r.consent_model or r.consent_commercial)
  on conflict (report_id) do update set last_release = excluded.last_release;
  return release;
end $$;

create function export.finish_release(release bigint, manifest jsonb) returns void
language sql security definer set search_path = '' as $$
  update export.releases set manifest = finish_release.manifest where id = finish_release.release and releases.manifest is null
$$;

alter table export.releases enable row level security;
alter table export.rows enable row level security;
revoke all on all functions in schema export from public;

create role onhold_export nologin;
grant usage on schema export to onhold_export;
grant select on export.company_day, export.support_flows, export.report_base to onhold_export;
grant execute on function export.begin_release(), export.finish_release(bigint, jsonb), export.day_part(smallint), export.cost_band(numeric) to onhold_export;
