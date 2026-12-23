-- Onhold backend: customer reports, moderation, daily company snapshots.
--
-- Rules this file enforces:
--   * One row per support contact, typed columns, no free-form JSON. Real reports only: synthetic
--     samples stay in data/reports-sample/ and never enter the database.
--   * The public can add a report (submit_report) and read published ones. Nothing else.
--   * A report is pending until a maintainer publishes it.
--   * No name, email, account or IP address is stored. Rate limiting keeps a salted hash for two days.

create schema if not exists intake;
revoke all on schema intake from public;

/* ---------- companies ---------- */

create table public.companies (
  slug      text primary key check (slug ~ '^[a-z0-9-]+$'),
  name      text not null,
  industry  text not null check (industry in ('airline', 'telecom', 'banking', 'retail-tech'))
);

/* ---------- reports ---------- */

create table public.reports (
  id                uuid primary key default gen_random_uuid(),
  schema_version    smallint not null default 1,
  company           text not null references public.companies (slug),
  status            text not null default 'pending' check (status in ('pending', 'published', 'rejected')),
  created_at        timestamptz not null default now(),
  reviewed_at       timestamptz,

  -- the contact
  contacted_on      date not null,
  contacted_hour    smallint check (contacted_hour between 0 and 23),          -- customer's local hour
  request           text not null check (request in ('refund', 'change', 'cancel', 'dispute', 'billing', 'technical', 'other')),
  channel           text not null check (channel in ('phone', 'chat', 'app', 'sms', 'social', 'email', 'in_person')),

  -- what happened
  ai_share          smallint not null check (ai_share between 0 and 100),
  reached_human     boolean not null,
  minutes_to_human  numeric(6, 1) check (minutes_to_human between 0 and 1440), -- first contact to agent
  reached_by        text check (reached_by in ('answered', 'asked', 'key', 'callback', 'handed', 'other')),
  outcome           text not null check (outcome in ('resolved', 'partial', 'unresolved')),
  contacts          smallint not null check (contacts between 1 and 50),
  total_minutes     integer check (total_minutes between 0 and 10080),         -- customer's own time, all contacts
  cost_usd          numeric(9, 2) check (cost_usd between 0 and 100000),       -- fees paid to get it done

  -- ratings, 1 to 5
  rating_overall    smallint not null check (rating_overall between 1 and 5),
  rating_access     smallint not null check (rating_access between 1 and 5),
  rating_speed      smallint not null check (rating_speed between 1 and 5),
  rating_resolution smallint not null check (rating_resolution between 1 and 5),
  rating_people     smallint check (rating_people between 1 and 5),
  rating_automation smallint check (rating_automation between 1 and 5),

  comment           text check (char_length(comment) between 1 and 600),

  -- the same cross-field rules as pipeline/validate.ts
  constraint agent_fields_need_agent check (reached_human or (minutes_to_human is null and reached_by is null and rating_people is null)),
  constraint automation_rating_needs_automation check (ai_share > 0 or rating_automation is null)
);

create index reports_company_day on public.reports (company, contacted_on) where status = 'published';
create index reports_queue on public.reports (created_at) where status = 'pending';

create function intake.stamp_review() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    new.reviewed_at := case when new.status = 'pending' then null else now() end;
  end if;
  return new;
end $$;

create trigger reports_stamp_review before update on public.reports
  for each row execute function intake.stamp_review();

/* ---------- report intake ---------- */

create table intake.salts (
  day   date primary key,
  salt  text not null default (gen_random_uuid()::text || gen_random_uuid()::text)
);

create table intake.submissions (
  visitor  text not null,          -- sha256(address + that day's salt)
  at       timestamptz not null default now()
);
create index submissions_visitor on intake.submissions (visitor, at);
create index submissions_at on intake.submissions (at);

-- PTxxx error codes become HTTP status codes in the Supabase API.
create function public.submit_report(report jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  headers  jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  address  text := coalesce(headers ->> 'cf-connecting-ip', trim(split_part(headers ->> 'x-forwarded-for', ',', 1)), 'unknown');
  today    date := (now() at time zone 'utc')::date;
  who      text;
  reached  boolean;
  share    smallint;
begin
  if report is null or jsonb_typeof(report) <> 'object' or octet_length(report::text) > 6000 then
    raise exception 'Report not readable' using errcode = 'PT400';
  end if;
  -- Hidden form field. People leave it empty; form-filling bots do not.
  if coalesce(report ->> 'website', '') <> '' then
    return jsonb_build_object('status', 'pending');
  end if;

  delete from intake.submissions where at < now() - interval '2 days';
  delete from intake.salts where day < today - 2;
  insert into intake.salts (day) values (today) on conflict do nothing;
  select encode(sha256(convert_to(address || s.salt, 'utf8')), 'hex') into who from intake.salts s where s.day = today;

  -- One submission at a time, so parallel requests cannot slip under the limits.
  perform pg_advisory_xact_lock(hashtext('onhold.submit_report'));
  if (select count(*) from intake.submissions where visitor = who and at > now() - interval '1 hour') >= 5
     or (select count(*) from intake.submissions where at > now() - interval '1 hour') >= 300 then
    raise exception 'Report limit reached' using errcode = 'PT429', hint = 'Retry after 1 hour';
  end if;

  if not exists (select 1 from public.companies c where c.slug = report ->> 'company') then
    raise exception 'Company not listed' using errcode = 'PT400';
  end if;
  if (report ->> 'contacted_on')::date not between today - 365 and today + 1 then
    raise exception 'Date outside last 365 days' using errcode = 'PT400';
  end if;

  reached := (report ->> 'reached_human')::boolean;
  share := (report ->> 'ai_share')::smallint;

  insert into public.reports (
    company, contacted_on, contacted_hour, request, channel, ai_share, reached_human, minutes_to_human, reached_by,
    outcome, contacts, total_minutes, cost_usd,
    rating_overall, rating_access, rating_speed, rating_resolution, rating_people, rating_automation, comment
  ) values (
    report ->> 'company',
    (report ->> 'contacted_on')::date,
    (report ->> 'contacted_hour')::smallint,
    report ->> 'request',
    report ->> 'channel',
    share,
    reached,
    case when reached then (report ->> 'minutes_to_human')::numeric end,
    case when reached then report ->> 'reached_by' end,
    report ->> 'outcome',
    (report ->> 'contacts')::smallint,
    (report ->> 'total_minutes')::integer,
    (report ->> 'cost_usd')::numeric,
    (report ->> 'rating_overall')::smallint,
    (report ->> 'rating_access')::smallint,
    (report ->> 'rating_speed')::smallint,
    (report ->> 'rating_resolution')::smallint,
    case when reached then (report ->> 'rating_people')::smallint end,
    case when share > 0 then (report ->> 'rating_automation')::smallint end,
    nullif(trim(regexp_replace(report ->> 'comment', '\s+', ' ', 'g')), '')
  );

  insert into intake.submissions (visitor) values (who);
  return jsonb_build_object('status', 'pending');
end $$;

/* ---------- daily snapshots ---------- */

create table public.company_snapshots (
  company           text not null references public.companies (slug),
  day               date not null,
  taken_at          timestamptz not null default now(),
  scoring_version   smallint not null,                   -- SCORING_VERSION in src/lib/scoring.ts

  -- from cited facts, computed by the site's own scoring code
  availability      smallint not null check (availability between 0 and 100),
  automation_first  smallint check (automation_first between 0 and 100),  -- 0 = agent answers, 100 = AI answers
  staffed_hours     numeric(4, 1) check (staffed_hours between 0 and 168),

  -- from published reports of the 30 days ending on `day`; null below 3 values
  reports           integer not null,
  wait_minutes      numeric(6, 1),                       -- median
  quality           numeric(3, 2),                       -- mean overall rating
  agent_share       numeric(4, 1),                       -- 100 minus mean automation share
  agent_rate        numeric(4, 1),                       -- % of reports that reached an agent
  resolved_rate     numeric(4, 1),                       -- % resolved
  primary key (company, day)
);

-- `facts` is an array of {company, name, industry, scoring_version, availability, automation_first, staffed_hours}.
-- Today's row can be retaken. Earlier days are frozen: they record what was known then.
create function public.take_snapshot(facts jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  today  date := (now() at time zone 'utc')::date;
  taken  integer;
begin
  insert into public.companies as c (slug, name, industry)
  select f ->> 'company', f ->> 'name', f ->> 'industry' from jsonb_array_elements(facts) f
  on conflict (slug) do update set name = excluded.name, industry = excluded.industry;

  insert into public.company_snapshots
    (company, day, taken_at, scoring_version, availability, automation_first, staffed_hours, reports, wait_minutes, quality, agent_share, agent_rate, resolved_rate)
  select
    f ->> 'company', today, now(), (f ->> 'scoring_version')::smallint,
    (f ->> 'availability')::smallint, (f ->> 'automation_first')::smallint, (f ->> 'staffed_hours')::numeric,
    r.n,
    case when r.waits >= 3 then r.wait end,
    case when r.n >= 3 then r.quality end,
    case when r.n >= 3 then r.agent_share end,
    case when r.n >= 3 then r.agent_rate end,
    case when r.n >= 3 then r.resolved_rate end
  from jsonb_array_elements(facts) f
  cross join lateral (
    select
      count(*)::integer as n,
      count(minutes_to_human) as waits,
      percentile_cont(0.5) within group (order by minutes_to_human) as wait,
      avg(rating_overall) as quality,
      100 - avg(ai_share) as agent_share,
      100 * avg(reached_human::integer) as agent_rate,
      100 * avg((outcome = 'resolved')::integer) as resolved_rate
    from public.reports
    where company = f ->> 'company' and status = 'published' and contacted_on between today - 29 and today
  ) r
  on conflict (company, day) do update set
    taken_at = excluded.taken_at, scoring_version = excluded.scoring_version,
    availability = excluded.availability, automation_first = excluded.automation_first, staffed_hours = excluded.staffed_hours,
    reports = excluded.reports, wait_minutes = excluded.wait_minutes, quality = excluded.quality,
    agent_share = excluded.agent_share, agent_rate = excluded.agent_rate, resolved_rate = excluded.resolved_rate;
  get diagnostics taken = row_count;
  return taken;
end $$;

/* ---------- modeling view ---------- */

-- One row per published report. `prior_*` is the last snapshot taken BEFORE the contact, so a model never
-- sees what was only known afterwards. Targets: outcome, resolved, minutes_to_human, total_minutes, cost_usd.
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

/* ---------- access ---------- */

alter table public.companies enable row level security;
alter table public.reports enable row level security;
alter table public.company_snapshots enable row level security;
alter table intake.salts enable row level security;
alter table intake.submissions enable row level security;

revoke all on public.companies, public.reports, public.company_snapshots, public.report_features from public, anon, authenticated;
revoke all on function public.submit_report(jsonb), public.take_snapshot(jsonb), intake.stamp_review() from public, anon, authenticated;

grant select on public.companies, public.company_snapshots to anon, authenticated;
-- Every column except the review trail.
grant select (
  id, schema_version, company, contacted_on, contacted_hour, request, channel, ai_share, reached_human, minutes_to_human,
  reached_by, outcome, contacts, total_minutes, cost_usd, rating_overall, rating_access, rating_speed, rating_resolution,
  rating_people, rating_automation, comment
) on public.reports to anon, authenticated;
create policy "companies are public" on public.companies for select to anon, authenticated using (true);
create policy "snapshots are public" on public.company_snapshots for select to anon, authenticated using (true);
create policy "published reports are public" on public.reports for select to anon, authenticated using (status = 'published');

grant execute on function public.submit_report(jsonb) to anon, authenticated;

grant select, insert, update, delete on public.companies, public.reports, public.company_snapshots to service_role;
grant select on public.report_features to service_role;
grant execute on function public.submit_report(jsonb), public.take_snapshot(jsonb) to service_role;
