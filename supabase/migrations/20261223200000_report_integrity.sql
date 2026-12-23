-- Protection against fake reports.
--
--   * The public can no longer add a report directly. The submit-report function checks the bot test first and
--     is the only caller of receive_report().
--   * A report counts only after the sender opens a link sent to their email address.
--   * One person, one counted report per company in 30 days.
--   * review_queue() flags bursts, copied comments, shared networks and runs of identical scores.
--   * No figure below 10 counted reports, and at most 5 full-weight reports per company per day.
--
-- The email address never reaches this database. The function sends a keyed hash of it, deleted after 90 days.

create extension if not exists pg_trgm with schema extensions;

alter table public.reports drop constraint reports_status_check;
alter table public.reports add constraint reports_status_check check (status in ('unconfirmed', 'pending', 'published', 'rejected'));
alter table public.reports alter column status set default 'unconfirmed';
alter table public.reports add column received_on date;                       -- day the sender confirmed (UTC)
update public.reports set received_on = (created_at at time zone 'utc')::date;
alter table public.reports add constraint confirmed_reports_have_a_day check (status = 'unconfirmed' or received_on is not null);
grant select (received_on) on public.reports to anon, authenticated;

create table intake.senders (
  report_id     uuid primary key references public.reports (id) on delete cascade,
  person        text not null,                    -- keyed hash of the email address
  network       text not null,                    -- sha256(address + that day's salt); cannot be linked across days
  disposable    boolean not null,
  token_hash    text not null unique,
  sent_at       timestamptz not null default now(),
  confirmed_at  timestamptz,
  is_repeat     boolean not null default false
);
create index senders_person on intake.senders (person, sent_at);
alter table intake.senders enable row level security;

/* ---------- intake ---------- */

drop function public.submit_report(jsonb);

-- Returns {"send": true} when a confirmation email should go out.
create function public.receive_report(report jsonb, person text, address text, disposable boolean, token_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  today    date := (now() at time zone 'utc')::date;
  net      text;
  reached  boolean;
  share    smallint;
  new_id   uuid;
begin
  if report is null or jsonb_typeof(report) <> 'object' or octet_length(report::text) > 6000 then
    raise exception 'Report not readable' using errcode = 'PT400';
  end if;
  if coalesce(person, '') = '' or coalesce(token_hash, '') = '' or coalesce(address, '') = '' then
    raise exception 'Sender missing' using errcode = 'PT400';
  end if;

  delete from public.reports where status = 'unconfirmed' and created_at < now() - interval '48 hours';
  delete from intake.submissions where at < now() - interval '2 days';
  delete from intake.salts where day < today - 2;
  insert into intake.salts (day) values (today) on conflict do nothing;
  select encode(sha256(convert_to(address || s.salt, 'utf8')), 'hex') into net from intake.salts s where s.day = today;

  -- One submission at a time, so parallel requests cannot slip under the limits.
  perform pg_advisory_xact_lock(hashtext('onhold.receive_report'));
  if (select count(*) from intake.submissions where visitor = net and at > now() - interval '1 hour') >= 5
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
  ) returning id into new_id;

  insert into intake.submissions (visitor) values (net);

  -- Three emails a day per person, so the form cannot be used to flood someone's inbox. The caller is not told.
  if (select count(*) from intake.senders s where s.person = receive_report.person and s.sent_at > now() - interval '1 day') >= 3 then
    delete from public.reports where id = new_id;
    return jsonb_build_object('send', false);
  end if;
  insert into intake.senders (report_id, person, network, disposable, token_hash)
  values (new_id, receive_report.person, net, coalesce(receive_report.disposable, false), receive_report.token_hash);
  return jsonb_build_object('send', true);
end $$;

-- Called by the confirmation page with the secret from the emailed link. Safe to call twice.
create function public.confirm_report(token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s     intake.senders;
  slug  text;
begin
  select * into s from intake.senders
  where token_hash = encode(sha256(convert_to(coalesce(token, ''), 'utf8')), 'hex')
    and (confirmed_at is not null or sent_at > now() - interval '48 hours');
  if not found then
    raise exception 'Link not valid' using errcode = 'PT404';
  end if;
  select company into slug from public.reports where id = s.report_id;

  if s.confirmed_at is null then
    perform pg_advisory_xact_lock(hashtext(s.person || slug));
    s.is_repeat := exists (
      select 1 from intake.senders o join public.reports r on r.id = o.report_id
      where o.person = s.person and o.report_id <> s.report_id and r.company = slug
        and r.status in ('pending', 'published') and o.confirmed_at > now() - interval '30 days'
    );
    update intake.senders set confirmed_at = now(), is_repeat = s.is_repeat where report_id = s.report_id and confirmed_at is null;
    update public.reports
      set status = case when s.is_repeat then 'rejected' else 'pending' end, received_on = (now() at time zone 'utc')::date
      where id = s.report_id and status = 'unconfirmed';
  end if;
  return jsonb_build_object('status', case when s.is_repeat then 'repeat' else 'received' end, 'company', slug);
end $$;

/* ---------- review ---------- */

-- Pending reports with reasons for a closer look. A flag is a question for the reviewer, not a verdict.
-- Worked out on every call, so a report is flagged even if the others arrived after it.
create function public.review_queue() returns table (
  id uuid, company text, contacted_on date, received_on date, request text, channel text, outcome text,
  rating_overall smallint, comment text, flags text[]
)
language sql stable security definer set search_path = '' as $$
  with live as (
    select r.*, s.person, s.network, s.disposable,
      -- every score given is the same extreme: 1 = all lowest, 5 = all highest, null = mixed
      case when r.rating_overall in (1, 5)
        and r.rating_access = r.rating_overall and r.rating_speed = r.rating_overall and r.rating_resolution = r.rating_overall
        and coalesce(r.rating_people, r.rating_overall) = r.rating_overall and coalesce(r.rating_automation, r.rating_overall) = r.rating_overall
        and not exists (
          select 1 from intake.senders o join public.reports p on p.id = o.report_id
          where o.person = s.person and o.report_id <> r.id and p.status = 'published')
      then r.rating_overall end as extreme
    from public.reports r left join intake.senders s on s.report_id = r.id
    where r.status in ('pending', 'published') and r.received_on >= (now() at time zone 'utc')::date - 90
  )
  select a.id, a.company, a.contacted_on, a.received_on, a.request, a.channel, a.outcome, a.rating_overall, a.comment,
    array_remove(array[
      case when (select count(*) from live b where b.company = a.company and b.received_on = a.received_on)
        >= greatest(6, 3 * (select count(*) from live b where b.company = a.company and b.received_on between a.received_on - 28 and a.received_on - 1) / 28.0)
        then 'burst' end,
      case when char_length(a.comment) >= 30 and exists (
        select 1 from live b where b.id <> a.id and char_length(b.comment) >= 30 and extensions.similarity(a.comment, b.comment) > 0.6)
        then 'copied comment' end,
      case when (select count(distinct b.person) from live b where b.company = a.company and b.network = a.network) >= 3
        then 'shared network' end,
      case when a.extreme is not null and (select count(*) from live b where b.company = a.company and b.extreme = a.extreme and abs(b.received_on - a.received_on) <= 7) >= 3
        then 'identical extreme scores' end,
      case when a.disposable then 'disposable email' end
    ], null)
  from live a where a.status = 'pending'
  order by a.created_at, a.id
$$;

/* ---------- figures ---------- */

-- Report figures for the 30 days ending on `until`. Keep in step with windowStats() in src/lib/trend.ts.
-- When more than 5 reports about a company were received on one day, they share the weight of 5.
create function intake.window_stats(slug text, until date) returns table (
  reports integer, wait_minutes numeric, quality numeric, agent_share numeric, agent_rate numeric, resolved_rate numeric
)
language sql stable set search_path = '' as $$
  with r as (
    select *, least(1, 5.0 / count(*) over (partition by p.received_on)) as w
    from public.reports p
    where p.company = slug and p.status = 'published' and p.contacted_on between until - 29 and until
  ),
  t as (select count(*)::integer as n, coalesce(sum(w), 0) as counted, count(minutes_to_human) as waits from r),
  o as (
    select minutes_to_human as v, sum(w) over (order by minutes_to_human, id) as upto, sum(w) over () / 2 as half
    from r where minutes_to_human is not null
  )
  select t.n,
    case when enough and t.waits >= 3 then (select (min(v) filter (where upto >= half - 1e-9) + min(v) filter (where upto > half + 1e-9)) / 2 from o) end,
    case when enough then (select sum(w * rating_overall) / sum(w) from r) end,
    case when enough then (select 100 - sum(w * ai_share) / sum(w) from r) end,
    case when enough then (select 100 * sum(w * reached_human::integer) / sum(w) from r) end,
    case when enough then (select 100 * sum(w * (outcome = 'resolved')::integer) / sum(w) from r) end
  from t cross join lateral (select t.counted >= 10 - 1e-9 as enough) e
$$;

create or replace function public.take_snapshot(facts jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  today  date := (now() at time zone 'utc')::date;
  taken  integer;
begin
  -- Daily clean-up: nothing needs a sender after 90 days.
  delete from intake.senders where sent_at < now() - interval '90 days';

  insert into public.companies as c (slug, name, industry)
  select f ->> 'company', f ->> 'name', f ->> 'industry' from jsonb_array_elements(facts) f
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

/* ---------- access ---------- */

revoke all on function public.receive_report(jsonb, text, text, boolean, text), public.confirm_report(text), public.review_queue(),
  intake.window_stats(text, date) from public, anon, authenticated;
grant execute on function public.receive_report(jsonb, text, text, boolean, text), public.review_queue() to service_role;
grant execute on function public.confirm_report(text) to anon, authenticated, service_role;
