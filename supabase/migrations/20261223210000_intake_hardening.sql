-- Closes ways around the fake report checks.
--
--   * New flags: listed company email, shared private email domain, alias email, earlier rejected report, rising
--     volume, scores that do not fit together, unusual wait. Rejected reports stay in the comparison, so
--     rejecting part of a wave does not clear the rest.
--   * The reviewer sees every value that moves a score.
--   * A score needs reports from 7 different days as well as 10 counted reports.
--   * Rejecting a published report also corrects the days it had already changed.
--   * Dropped reports do not use up the site-wide allowance. The limits are in intake.limits.
--   * "Not my report" in the email deletes the report and stops further mail to that person.
--   * Control and invisible characters are removed from comments, so they cannot hide text from the reviewer.
--   * Private rows are cleaned up daily, also when no reports come in.

alter table public.companies add column staff_domains text[] not null default '{}';
alter table intake.senders
  add column domain_key text,                              -- keyed hash; null for the big mail providers
  add column alias boolean not null default false,
  add column listed_company boolean not null default false,
  add column copied boolean not null default false;
alter table intake.submissions add column mailed boolean not null default true;
create index reports_comment_words on public.reports using gin (comment extensions.gin_trgm_ops);
create index reports_received on public.reports (company, received_on);

create table intake.limits (
  only_row          boolean primary key default true check (only_row),
  per_address_hour  integer not null default 5,
  per_person_day    integer not null default 3,
  all_hour          integer not null default 300,
  all_day           integer not null default 1000          -- keep below the mail service's daily quota
);
insert into intake.limits default values;
alter table intake.limits enable row level security;

create table intake.blocked (
  person  text primary key,                                -- keyed hash of the email address
  at      timestamptz not null default now()
);
alter table intake.blocked enable row level security;

/* ---------- intake ---------- */

drop function public.receive_report(jsonb, text, text, boolean, text);

-- sender: person, address, token_hash, mail_domain, domain_key, disposable, alias.
-- The address and mail_domain are used here and not stored.
create function public.receive_report(report jsonb, sender jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  who      text := sender ->> 'person';
  limits   intake.limits;
  today    date := (now() at time zone 'utc')::date;
  net      text;
  reached  boolean;
  share    smallint;
  new_id   uuid;
begin
  if report is null or jsonb_typeof(report) <> 'object' or octet_length(report::text) > 6000 then
    raise exception 'Report not readable' using errcode = 'PT400';
  end if;
  if coalesce(who, '') = '' or coalesce(sender ->> 'token_hash', '') = '' or coalesce(sender ->> 'address', '') = '' then
    raise exception 'Sender missing' using errcode = 'PT400';
  end if;

  delete from public.reports where status = 'unconfirmed' and created_at < now() - interval '48 hours';
  insert into intake.salts (day) values (today) on conflict do nothing;
  select encode(sha256(convert_to((sender ->> 'address') || s.salt, 'utf8')), 'hex') into net from intake.salts s where s.day = today;

  -- One submission at a time, so parallel requests cannot slip under the limits.
  perform pg_advisory_xact_lock(hashtext('onhold.receive_report'));
  select * into limits from intake.limits;
  if (select count(*) from intake.submissions where visitor = net and at > now() - interval '1 hour') >= limits.per_address_hour then
    raise exception 'Report limit reached' using errcode = 'PT429', hint = 'Retry after 1 hour';
  end if;
  -- Blocked or over the limit: the caller is not told, and it does not use up the site-wide allowance.
  if exists (select 1 from intake.blocked k where k.person = who)
     or (select count(*) from intake.senders s where s.person = who and s.sent_at > now() - interval '1 day') >= limits.per_person_day then
    insert into intake.submissions (visitor, mailed) values (net, false);
    return jsonb_build_object('send', false);
  end if;
  if (select count(*) from intake.submissions where mailed and at > now() - interval '1 hour') >= limits.all_hour
     or (select count(*) from intake.submissions where mailed and at > now() - interval '1 day') >= limits.all_day then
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
    nullif(trim(regexp_replace(report ->> 'comment', '[[:space:][:cntrl:]\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+', ' ', 'g')), '')
  ) returning id into new_id;

  insert into intake.submissions (visitor) values (net);
  insert into intake.senders (report_id, person, network, token_hash, domain_key, disposable, alias, listed_company)
  values (
    new_id, who, net, sender ->> 'token_hash', sender ->> 'domain_key',
    coalesce((sender ->> 'disposable')::boolean, false), coalesce((sender ->> 'alias')::boolean, false),
    exists (
      select 1 from public.companies c, unnest(c.staff_domains) d
      where sender ->> 'mail_domain' = d or sender ->> 'mail_domain' like '%.' || d
    )
  );
  -- What the email shows, so that someone who never sent a report can tell.
  return (
    select jsonb_build_object('send', true, 'company', c.name, 'request', r.request, 'channel', r.channel, 'date', r.contacted_on, 'outcome', r.outcome, 'rating', r.rating_overall)
    from public.reports r join public.companies c on c.slug = r.company where r.id = new_id
  );
end $$;

create or replace function public.confirm_report(token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s     intake.senders;
  slug  text;
  words text;
  same  uuid[];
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

    -- Compared once, here. The index keeps this quick, and the review list does not have to compare everything.
    select comment into words from public.reports where id = s.report_id;
    if char_length(words) >= 30 and not s.is_repeat then
      select array_agg(r.id) into same from public.reports r
      where r.comment operator(extensions.%) words and extensions.similarity(r.comment, words) > 0.6
        and r.id <> s.report_id and char_length(r.comment) >= 30 and r.status <> 'unconfirmed'
        and r.received_on >= (now() at time zone 'utc')::date - 90;
      update intake.senders set copied = true where same is not null and report_id = any (same || s.report_id);
    end if;
  end if;
  return jsonb_build_object('status', case when s.is_repeat then 'repeat' else 'received' end, 'company', slug);
end $$;

-- "Not my report". Works with the same link.
create function public.decline_report(token text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s  intake.senders;
begin
  select * into s from intake.senders where token_hash = encode(sha256(convert_to(coalesce(token, ''), 'utf8')), 'hex');
  if not found then
    raise exception 'Link not valid' using errcode = 'PT404';
  end if;
  insert into intake.blocked (person) values (s.person) on conflict do nothing;
  update public.reports set status = 'rejected' where id = s.report_id and status = 'published';
  delete from public.reports where id = s.report_id and status in ('unconfirmed', 'pending');
end $$;

/* ---------- review ---------- */

drop function public.review_queue();

-- Pending reports, oldest first, with everything that moves a score and reasons for a closer look.
-- A flag is a question for the reviewer, not a verdict. Worked out on every call, so a report is flagged even
-- if the others arrived after it.
create function public.review_queue(ids uuid[] default null, max integer default 100) returns table (
  id uuid, company text, contacted_on date, received_on date, request text, channel text, outcome text,
  reached_human boolean, minutes_to_human numeric, ai_share smallint, contacts smallint, total_minutes integer, cost_usd numeric,
  ratings smallint[], comment text, flags text[]
)
language sql stable security definer set search_path = '' as $$
  with live as materialized (
    select r.id, r.company, r.received_on, r.status, s.person, s.network, s.domain_key,
      -- every score given is the same extreme: 1 = all lowest, 5 = all highest, null = mixed
      case when r.rating_overall in (1, 5)
        and r.rating_access = r.rating_overall and r.rating_speed = r.rating_overall and r.rating_resolution = r.rating_overall
        and coalesce(r.rating_people, r.rating_overall) = r.rating_overall and coalesce(r.rating_automation, r.rating_overall) = r.rating_overall
      then r.rating_overall end as extreme
    from public.reports r left join intake.senders s on s.report_id = r.id
    where r.status <> 'unconfirmed' and not coalesce(s.is_repeat, false) and r.received_on >= (now() at time zone 'utc')::date - 90
  ),
  page as (
    select r.* from public.reports r
    where r.status = 'pending' and (review_queue.ids is null or r.id = any (review_queue.ids))
    order by r.created_at, r.id limit least(review_queue.max, 500)
  )
  select a.id, a.company, a.contacted_on, a.received_on, a.request, a.channel, a.outcome,
    a.reached_human, a.minutes_to_human, a.ai_share, a.contacts, a.total_minutes, a.cost_usd,
    array[a.rating_overall, a.rating_access, a.rating_speed, a.rating_resolution, a.rating_people, a.rating_automation], a.comment,
    array_remove(array[
      -- the usual level counts published reports only, so waiting fakes cannot raise it
      case when n.same_day >= greatest(6, 3 * n.published_before / 28.0) then 'burst' end,
      case when n.month >= greatest(20, 3 * n.published_month_before) then 'rising volume' end,
      case when s.copied then 'copied comment' end,
      case when n.on_network >= 3 then 'shared network' end,
      case when n.same_extreme >= 3 then 'identical extreme scores' end,
      case when abs(a.rating_overall - (a.rating_access + a.rating_speed + a.rating_resolution) / 3.0) >= 2 then 'scores do not match' end,
      case when a.minutes_to_human >= 240 or (a.minutes_to_human = 0 and a.channel = 'phone') then 'unusual wait' end,
      case when s.disposable then 'disposable email' end,
      case when s.alias then 'alias email' end,
      case when s.listed_company then 'listed company email' end,
      case when n.on_domain >= 3 then 'shared email domain' end,
      case when exists (
        select 1 from intake.senders o join public.reports p on p.id = o.report_id
        where o.person = s.person and p.status = 'rejected' and not o.is_repeat)
        then 'earlier report rejected' end
    ], null)
  from page a
  left join intake.senders s on s.report_id = a.id
  cross join lateral (
    select
      count(*) filter (where b.received_on = a.received_on) as same_day,
      count(*) filter (where b.status = 'published' and b.received_on between a.received_on - 28 and a.received_on - 1) as published_before,
      count(*) filter (where b.received_on between a.received_on - 27 and a.received_on) as month,
      count(*) filter (where b.status = 'published' and b.received_on between a.received_on - 55 and a.received_on - 28) as published_month_before,
      count(distinct b.person) filter (where b.network = s.network) as on_network,
      count(distinct b.person) filter (where b.domain_key = s.domain_key) as on_domain,
      count(*) filter (where b.extreme = own.extreme and abs(b.received_on - a.received_on) <= 7) as same_extreme
    from live b left join live own on own.id = a.id
    where b.company = a.company
  ) n
  order by a.created_at, a.id
$$;

-- The bigger picture for the reviewer: does the waiting set pull a company away from its published reports?
create function public.review_summary() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'mailed_day', (select count(*) from intake.submissions where mailed and at > now() - interval '1 day'),
    'limit_day', (select all_day from intake.limits),
    'pending', (select count(*) from public.reports where status = 'pending'),
    'companies', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.company) from (
        select company,
          count(*) filter (where status = 'pending') as pending,
          round(avg(rating_overall) filter (where status = 'pending'), 1) as pending_quality,
          round(avg(minutes_to_human) filter (where status = 'pending')) as pending_wait,
          count(*) filter (where status = 'published') as published,
          round(avg(rating_overall) filter (where status = 'published'), 1) as published_quality,
          round(avg(minutes_to_human) filter (where status = 'published')) as published_wait
        from public.reports where received_on >= (now() at time zone 'utc')::date - 27
        group by company having count(*) filter (where status = 'pending') > 0
      ) c), '[]'::jsonb)
  )
$$;

/* ---------- figures ---------- */

-- Keep in step with windowStats() in src/lib/trend.ts.
create or replace function intake.window_stats(slug text, until date) returns table (
  reports integer, wait_minutes numeric, quality numeric, agent_share numeric, agent_rate numeric, resolved_rate numeric
)
language sql stable set search_path = '' as $$
  with r as (
    select *, least(1, 5.0 / count(*) over (partition by p.received_on)) as w
    from public.reports p
    where p.company = slug and p.status = 'published' and p.contacted_on between until - 29 and until and p.received_on <= until
  ),
  t as (select count(*)::integer as n, coalesce(sum(w), 0) as counted, count(minutes_to_human) as waits, count(distinct received_on) as days from r),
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
  from t cross join lateral (select t.counted >= 10 - 1e-9 and t.days >= 7 as enough) e
$$;

create or replace function public.take_snapshot(facts jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  today  date := (now() at time zone 'utc')::date;
  taken  integer;
begin
  -- Daily clean-up: nothing needs a sender after 90 days.
  delete from intake.blocked where at < now() - interval '1 year';
  delete from intake.senders where sent_at < now() - interval '90 days';
  delete from intake.submissions where at < now() - interval '2 days';
  delete from intake.salts where day < today - 2;
  delete from public.reports where status = 'unconfirmed' and created_at < now() - interval '48 hours';

  insert into public.companies as c (slug, name, industry, staff_domains)
  select f ->> 'company', f ->> 'name', f ->> 'industry', array(select jsonb_array_elements_text(coalesce(f -> 'staff_domains', '[]')))
  from jsonb_array_elements(facts) f
  on conflict (slug) do update set name = excluded.name, industry = excluded.industry, staff_domains = excluded.staff_domains;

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

-- A published report that turns out to be fake is taken out of the days it had already changed.
create function intake.correct_snapshots() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.company_snapshots s
  set (reports, wait_minutes, quality, agent_share, agent_rate, resolved_rate) = (select w.* from intake.window_stats(s.company, s.day) w)
  where s.company = old.company and s.day between greatest(old.contacted_on, old.received_on) and old.contacted_on + 29;
  return null;
end $$;
create trigger reports_correct_snapshots after update of status on public.reports
  for each row when (old.status = 'published' and new.status <> 'published') execute function intake.correct_snapshots();

/* ---------- access ---------- */

revoke all on function public.receive_report(jsonb, jsonb), public.decline_report(text), public.review_queue(uuid[], integer), public.review_summary(),
  intake.correct_snapshots() from public, anon, authenticated;
grant execute on function public.receive_report(jsonb, jsonb), public.review_queue(uuid[], integer), public.review_summary() to service_role;
grant execute on function public.decline_report(text) to anon, authenticated, service_role;
