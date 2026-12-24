-- Intake and figures for millions of reports a day.
--
--   * Reports arrive in batches from a queue (ingest_batch). No global lock, and a bad row does not sink its batch.
--   * reports is partitioned by month.
--   * Trust tiers: 0 = passed the bot test, 1 = email confirmed, 2 = reserved. Every report enters at 0.
--   * A scoring job stores flags on each report. Clean reports publish themselves, the rest are held.
--   * The public sees comment_public only. The comment as written is private and deleted after 90 days.
--   * Figures come from daily rollups, so their cost does not grow with the number of reports.

/* ---------- clear the way ---------- */

drop view public.report_features;
drop function public.receive_report(jsonb, jsonb);
drop function public.confirm_report(text);
drop function public.decline_report(text);
drop function public.review_queue(uuid[], integer);
drop function public.review_summary();
drop function intake.window_stats(text, date);
drop trigger reports_correct_snapshots on public.reports;
drop function intake.correct_snapshots();

-- Kept until their rows are moved over, at the end of the table section.
alter table public.reports rename to reports_v1;
alter table intake.senders rename to senders_v1;
alter index public.reports_company_day rename to reports_v1_company_day;
alter index public.reports_queue rename to reports_v1_queue;
alter index public.reports_received rename to reports_v1_received;
alter index public.reports_pkey rename to reports_v1_pkey;
alter index intake.senders_pkey rename to senders_v1_pkey;
alter index intake.senders_person rename to senders_v1_person;
alter index intake.senders_token_hash_key rename to senders_v1_token_hash_key;

/* ---------- tables ---------- */

create table public.reports (
  id                uuid not null,
  created_at        timestamptz not null default now(),
  schema_version    smallint not null default 2,
  company           text not null references public.companies (slug),
  status            text not null default 'pending' check (status in ('pending', 'held', 'published', 'rejected')),
  tier              smallint not null default 0 check (tier between 0 and 2),
  received_on       date not null,
  scored_at         timestamptz,
  reviewed_at       timestamptz,
  flags             text[] not null default '{}',

  -- the contact
  contacted_on      date not null,
  contacted_hour    smallint check (contacted_hour between 0 and 23),
  request           text not null check (request in ('refund', 'change', 'cancel', 'dispute', 'billing', 'technical', 'other')),
  channel           text not null check (channel in ('phone', 'chat', 'app', 'sms', 'social', 'email', 'in_person')),

  -- what happened
  ai_share          smallint not null check (ai_share between 0 and 100),
  reached_human     boolean not null,
  minutes_to_human  numeric(6, 1) check (minutes_to_human between 0 and 1440),
  reached_by        text check (reached_by in ('answered', 'asked', 'key', 'callback', 'handed', 'other')),
  outcome           text not null check (outcome in ('resolved', 'partial', 'unresolved')),
  contacts          smallint not null check (contacts between 1 and 50),
  total_minutes     integer check (total_minutes between 0 and 10080),
  cost_usd          numeric(9, 2) check (cost_usd between 0 and 100000),

  -- ratings, 1 to 5
  rating_overall    smallint not null check (rating_overall between 1 and 5),
  rating_access     smallint not null check (rating_access between 1 and 5),
  rating_speed      smallint not null check (rating_speed between 1 and 5),
  rating_resolution smallint not null check (rating_resolution between 1 and 5),
  rating_people     smallint check (rating_people between 1 and 5),
  rating_automation smallint check (rating_automation between 1 and 5),
  -- every score given is the same extreme: 1 = all lowest, 5 = all highest, null = mixed
  extreme           smallint generated always as (
    case when rating_overall in (1, 5)
      and rating_access = rating_overall and rating_speed = rating_overall and rating_resolution = rating_overall
      and coalesce(rating_people, rating_overall) = rating_overall and coalesce(rating_automation, rating_overall) = rating_overall
    then rating_overall end) stored,

  comment_public    text check (char_length(comment_public) between 1 and 700),
  comment_state     text not null default 'none' check (comment_state in ('none', 'clean', 'held', 'removed')),
  comment_hash      text,                       -- of the normalized words, to find copies

  -- what the reporter agreed to; publishing is a condition of sending
  consent_version   smallint,
  consent_model     boolean not null default false,
  consent_commercial boolean not null default false,

  primary key (id, created_at),
  constraint agent_fields_need_agent check (reached_human or (minutes_to_human is null and reached_by is null and rating_people is null)),
  constraint automation_rating_needs_automation check (ai_share > 0 or rating_automation is null)
) partition by range (created_at);

-- Partitions live in the private schema, so the API cannot address one directly.
create table intake.reports_default partition of public.reports default;

create index reports_company_day on public.reports (company, contacted_on) where status = 'published';
create index reports_received on public.reports (company, received_on);
create index reports_unscored on public.reports (created_at) where status = 'pending' and scored_at is null;
create index reports_held on public.reports (created_at) where status = 'held' or comment_state = 'held';
create index reports_comment_hash on public.reports (comment_hash) where comment_hash is not null;
create index reports_id on public.reports (id);

create function intake.ensure_partitions(first date default current_date, months integer default 4) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m date;
  name text;
begin
  for i in 0 .. months - 1 loop
    m := (date_trunc('month', first) + make_interval(months => i))::date;
    name := 'reports_' || to_char(m, 'YYYY_MM');
    if to_regclass('intake.' || name) is null then
      execute format('create table intake.%I partition of public.reports for values from (%L) to (%L)',
        name, m::text || ' 00:00:00+00', (m + interval '1 month')::date::text || ' 00:00:00+00');
    end if;
  end loop;
end $$;

select intake.ensure_partitions(least(current_date, coalesce((select min(created_at)::date from public.reports_v1), current_date)), 1);
do $$
declare m date := date_trunc('month', coalesce((select min(created_at) from public.reports_v1), now()))::date;
begin
  while m <= date_trunc('month', now() + interval '3 months') loop
    perform intake.ensure_partitions(m, 1);
    m := (m + interval '1 month')::date;
  end loop;
end $$;

-- Ids already taken in, so that a redelivered queue message does nothing.
create table intake.ids (id uuid primary key, at timestamptz not null default now());
create index ids_at on intake.ids (at);

create table intake.senders (
  report_id      uuid primary key,
  person         text,                            -- keyed hash of the email address, if one was given
  network        text not null,                   -- sha256(address + that day's salt)
  token_hash     text unique,
  domain_key     text,
  disposable     boolean not null default false,
  alias          boolean not null default false,
  listed_company boolean not null default false,
  is_repeat      boolean not null default false,
  sent_at        timestamptz not null default now(),
  mailed_at      timestamptz,
  confirmed_at   timestamptz
);
create index senders_person on intake.senders (person, sent_at) where person is not null;
create index senders_network on intake.senders (network, sent_at);
create index senders_domain on intake.senders (domain_key) where domain_key is not null;
create index senders_sent on intake.senders (sent_at);

create table intake.receipts (report_id uuid primary key, delete_hash text not null);
create index receipts_hash on intake.receipts (delete_hash);

create table intake.comments (report_id uuid primary key, comment text not null, at timestamptz not null default now());
create index comments_at on intake.comments (at);

-- MinHash bands of comments, to find near copies.
create table intake.bands (band text not null, received_on date not null, report_id uuid not null);
create index bands_band on intake.bands (band, received_on);
create index bands_report on intake.bands (report_id);
create index bands_received on intake.bands (received_on);

create table intake.deletions (report_id uuid primary key, at timestamptz not null default now());

-- No report content: a refused row is not evidence of anything and may hold private text.
create table intake.rejects (id uuid, reason text not null, at timestamptz not null default now());

create table intake.mail_counts (hour timestamptz primary key, n integer not null);

-- What the scoring job has seen per company and day. Only that job writes it.
create table intake.day_counts (
  company   text not null,
  day       date not null,
  reports   integer not null default 0,
  published integer not null default 0,
  low       integer not null default 0,          -- all scores lowest
  high      integer not null default 0,          -- all scores highest
  primary key (company, day)
);

create table intake.day_weights (
  company     text not null,
  received_on date not null,
  raw         numeric not null,                  -- weight before the daily cap
  primary key (company, received_on)
);

create table intake.day_stats (
  company     text not null,
  contacted_on date not null,
  received_on date not null,
  n           integer not null,
  n1          integer not null,                  -- tier 1 and above
  w           numeric not null,
  w1          numeric not null,
  overall     numeric not null,
  ai          numeric not null,
  human       numeric not null,
  resolved    numeric not null,
  wait_n      integer not null,
  waits       jsonb not null,                    -- minutes -> weight, for the median
  primary key (company, contacted_on, received_on)
);
create index day_stats_received on intake.day_stats (company, received_on);

create table intake.dirty (
  company text not null,
  day     date not null,
  correct boolean not null default false,        -- a published report was taken away: fix earlier snapshots
  primary key (company, day, correct)
);

create table intake.worked (company text primary key, body jsonb not null, at timestamptz not null default now());

alter table intake.limits rename column all_hour to mail_hour;
alter table intake.limits rename column all_day to mail_day;
-- Phone carriers put many people behind one address, so this is looser than one person needs.
alter table intake.limits alter column per_address_hour set default 30;
update intake.limits set per_address_hour = 30;
drop table intake.submissions;

-- 'scores do not match' and 'unusual wait' are recorded and do not hold: honest reports raise them often, and holding
-- every long wait would make a company look quicker than it is.
--
-- Starting values for the fake report flags. Tune the hosted copy with SQL: values that decide what gets
-- held should not be readable in a public repository.
create table intake.thresholds (
  only_row      boolean primary key default true check (only_row),
  burst_min     integer not null default 50,     -- reports on a company in a day...
  burst_factor  numeric not null default 3,      -- ...and this many times its usual day
  rising_min    integer not null default 500,    -- reports in 28 days...
  rising_factor numeric not null default 3,      -- ...and this many times what was published in the 28 before
  network_min   integer not null default 3,      -- reports from one network on a company in a day...
  network_share numeric not null default 0.05,   -- ...and this share of that day
  extreme_min   integer not null default 3,      -- same all-lowest or all-highest scores in 7 days...
  extreme_share numeric not null default 0.4,    -- ...and this share of those days
  domain_min    integer not null default 3,      -- people on one private email domain
  holds         text[] not null default array['burst', 'rising volume', 'copied comment', 'shared network', 'identical extreme scores',
                  'disposable email', 'alias email', 'listed company email', 'shared email domain', 'earlier report rejected']
);
insert into intake.thresholds default values;

alter table intake.ids enable row level security;
alter table intake.senders enable row level security;
alter table intake.receipts enable row level security;
alter table intake.comments enable row level security;
alter table intake.bands enable row level security;
alter table intake.deletions enable row level security;
alter table intake.rejects enable row level security;
alter table intake.mail_counts enable row level security;
alter table intake.day_counts enable row level security;
alter table intake.day_weights enable row level security;
alter table intake.day_stats enable row level security;
alter table intake.dirty enable row level security;
alter table intake.worked enable row level security;
alter table intake.thresholds enable row level security;
alter table intake.reports_default enable row level security;

/* ---------- move the old rows ---------- */

-- Unconfirmed rows are left behind: they would have been deleted within 48 hours.
-- Reports still waiting for review stay waiting. All of these had a confirmed email.
insert into public.reports (
  id, created_at, schema_version, company, status, tier, received_on, scored_at, reviewed_at, contacted_on, contacted_hour, request,
  channel, ai_share, reached_human, minutes_to_human, reached_by, outcome, contacts, total_minutes, cost_usd, rating_overall,
  rating_access, rating_speed, rating_resolution, rating_people, rating_automation, comment_public, comment_state)
select id, created_at, schema_version, company, case status when 'pending' then 'held' else status end, 1, received_on, created_at, reviewed_at,
  contacted_on, contacted_hour, request, channel, ai_share, reached_human, minutes_to_human, reached_by, outcome, contacts, total_minutes,
  cost_usd, rating_overall, rating_access, rating_speed, rating_resolution, rating_people, rating_automation,
  case when status = 'published' then comment end,
  case when comment is null then 'none' when status = 'published' then 'clean' else 'held' end
from public.reports_v1 where status <> 'unconfirmed';

insert into intake.ids (id, at) select id, created_at from public.reports_v1 where status <> 'unconfirmed';
insert into intake.comments (report_id, comment, at) select id, comment, created_at from public.reports_v1 where comment is not null and status <> 'unconfirmed';
insert into intake.senders (report_id, person, network, token_hash, domain_key, disposable, alias, listed_company, is_repeat, sent_at, mailed_at, confirmed_at)
select s.report_id, s.person, s.network, s.token_hash, s.domain_key, s.disposable, s.alias, s.listed_company, s.is_repeat, s.sent_at, s.sent_at, s.confirmed_at
from intake.senders_v1 s join public.reports_v1 r on r.id = s.report_id where r.status <> 'unconfirmed';

drop table intake.senders_v1;
drop table public.reports_v1;
drop function intake.stamp_review();

/* ---------- changes to mark ---------- */

create function intake.stamp_and_mark() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.status is distinct from old.status and new.status in ('published', 'rejected') and new.scored_at is not distinct from old.scored_at then
      new.reviewed_at := now();
    end if;
  end if;
  return new;
end $$;
create trigger reports_stamp before update on public.reports for each row execute function intake.stamp_and_mark();

create function intake.mark_dirty() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  was boolean := tg_op <> 'INSERT' and old.status = 'published';
  is_ boolean := tg_op <> 'DELETE' and new.status = 'published';
begin
  if was then
    insert into intake.dirty values (old.company, old.received_on, not is_) on conflict do nothing;
  end if;
  if is_ then
    insert into intake.dirty values (new.company, new.received_on, false) on conflict do nothing;
  end if;
  return null;
end $$;
create trigger reports_dirty after insert or delete or update of status, tier, received_on, company on public.reports
  for each row execute function intake.mark_dirty();

/* ---------- intake ---------- */

-- One queue message. `item`: {id, created_at, report: {...columns, comment, comment_public, comment_state, comment_hash,
-- comment_bands}, sender: {address, person, domain_key, mail_domain, disposable, alias}, delete_hash,
-- consent: {version, model, commercial}}. Raises on a bad row.
create function intake.ingest_one(item jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r        jsonb := item -> 'report';
  s        jsonb := item -> 'sender';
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
  if rid is null or at_ is null or coalesce(s ->> 'address', '') = '' or coalesce(item ->> 'delete_hash', '') = '' then
    raise exception 'Sender missing' using errcode = 'PT400';
  end if;

  select encode(sha256(convert_to((s ->> 'address') || t.salt, 'utf8')), 'hex') into net from intake.salts t where t.day = day_;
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
  insert into intake.receipts (report_id, delete_hash) values (rid, item ->> 'delete_hash');
  insert into intake.senders (report_id, person, network, domain_key, disposable, alias, listed_company, sent_at)
  values (
    rid, s ->> 'person', net, s ->> 'domain_key',
    coalesce((s ->> 'disposable')::boolean, false), coalesce((s ->> 'alias')::boolean, false),
    exists (
      select 1 from public.companies c, unnest(c.staff_domains) d
      where s ->> 'mail_domain' = d or s ->> 'mail_domain' like '%.' || d
    ),
    at_
  );
end $$;

-- A batch from the queue. Returns the confirmation emails to send: [{id, company, request, channel, date, outcome, rating}].
-- `tokens` maps report id to the hash of the link token the caller made for it.
create function public.ingest_batch(items jsonb, tokens jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  item     jsonb;
  limits   intake.limits;
  room     integer;
  sent     integer := 0;
  mail     jsonb := '[]';
  this_hour timestamptz := date_trunc('hour', now());
  o        record;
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

  select * into limits from intake.limits;
  room := least(
    limits.mail_hour - coalesce((select sum(n) from intake.mail_counts where hour = this_hour), 0),
    limits.mail_day - coalesce((select sum(n) from intake.mail_counts where hour > this_hour - interval '24 hours'), 0));

  for o in
    select s.report_id, s.person, c.name, r.request, r.channel, r.contacted_on, r.outcome, r.rating_overall
    from jsonb_array_elements(items) i
    join intake.senders s on s.report_id = (i ->> 'id')::uuid
    join public.reports r on r.id = s.report_id
    join public.companies c on c.slug = r.company
    where s.person is not null and s.mailed_at is null and tokens ? (i ->> 'id')
  loop
    exit when sent >= room;
    continue when exists (select 1 from intake.blocked b where b.person = o.person);
    continue when (select count(*) from intake.senders x where x.person = o.person and x.mailed_at > now() - interval '1 day')
      >= limits.per_person_day;
    update intake.senders set mailed_at = now(), token_hash = tokens ->> o.report_id::text where report_id = o.report_id;
    sent := sent + 1;
    mail := mail || jsonb_build_object('id', o.report_id, 'company', o.name, 'request', o.request, 'channel', o.channel,
      'date', o.contacted_on, 'outcome', o.outcome, 'rating', o.rating_overall);
  end loop;

  if sent > 0 then
    insert into intake.mail_counts as m (hour, n) values (this_hour, sent) on conflict (hour) do update set n = m.n + excluded.n;
  end if;
  return mail;
end $$;

-- The mail service failed: allow the redelivered message to try again.
create function public.unmail(ids uuid[]) returns void
language sql security definer set search_path = '' as $$
  update intake.senders set mailed_at = null, token_hash = null where report_id = any (ids) and confirmed_at is null
$$;

-- Called by the confirmation page with the secret from the emailed link. Safe to call twice.
create function public.confirm_report(token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s     intake.senders;
  slug  text;
begin
  select * into s from intake.senders
  where token_hash = encode(sha256(convert_to(coalesce(token, ''), 'utf8')), 'hex')
    and (confirmed_at is not null or mailed_at > now() - interval '48 hours');
  if not found then
    raise exception 'Link not valid' using errcode = 'PT404';
  end if;
  select company into slug from public.reports where id = s.report_id;
  if not found then
    raise exception 'Link not valid' using errcode = 'PT404';
  end if;

  if s.confirmed_at is null then
    perform pg_advisory_xact_lock(hashtext(s.person || slug));
    s.is_repeat := exists (
      select 1 from intake.senders o join public.reports r on r.id = o.report_id
      where o.person = s.person and o.report_id <> s.report_id and r.company = slug
        and r.status <> 'rejected' and o.confirmed_at > now() - interval '30 days'
    );
    update intake.senders set confirmed_at = now(), is_repeat = s.is_repeat where report_id = s.report_id and confirmed_at is null;
    if s.is_repeat then
      update public.reports set status = 'rejected' where id = s.report_id;
    else
      update public.reports set tier = 1 where id = s.report_id;
    end if;
  end if;
  return jsonb_build_object('status', case when s.is_repeat then 'repeat' else 'received' end, 'company', slug);
end $$;

create function intake.erase(rid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.reports where id = rid;
  delete from intake.senders where report_id = rid;
  delete from intake.receipts where report_id = rid;
  delete from intake.comments where report_id = rid;
  delete from intake.bands where report_id = rid;
  -- Exports built from here on leave it out.
  insert into intake.deletions (report_id) values (rid) on conflict do nothing;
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
  perform intake.erase(s.report_id);
end $$;

-- The reporter's own receipt code, shown once after sending.
create function public.delete_report(code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ids  uuid[];
  rid  uuid;
begin
  select array_agg(report_id) into ids from intake.receipts
  where delete_hash = encode(sha256(convert_to(coalesce(code, ''), 'utf8')), 'hex');
  if ids is null then
    raise exception 'Code not valid' using errcode = 'PT404';
  end if;
  foreach rid in array ids loop
    perform intake.erase(rid);
  end loop;
end $$;

/* ---------- scoring ---------- */

-- Gives each new report its flags, then publishes it or holds it. Only one run at a time.
create function public.score_reports(max integer default 5000) returns integer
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
  nets as materialized (
    select b.company, b.received_on, s.network, count(*) as n
    from (select distinct b.company, b.received_on, s.network from batch b join intake.senders s on s.report_id = b.id) k
    join intake.senders s on s.network = k.network
    join public.reports b on b.id = s.report_id and b.company = k.company and b.received_on = k.received_on
    group by b.company, b.received_on, s.network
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

/* ---------- figures ---------- */

-- Rebuilds one company's rollup for the reports received on one day. Weights are defined here and, for the site's own
-- sums, in dayWeights() in src/lib/scoring.ts. Keep them in step.
--   * tier 1 and above weigh 1, tier 0 weighs 0.2
--   * tier 0 supplies at most half of a day's weight
--   * a day weighs at most max(5, 3 x the median day of the 28 before it)
create function intake.recompute(slug text, day_ date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  n0      integer;
  w_1     numeric;
  w_0     numeric;
  cap     numeric;
  scale   numeric;
begin
  select count(*) filter (where tier = 0), count(*) filter (where tier >= 1) into n0, w_1
  from public.reports where company = slug and received_on = day_ and status = 'published';
  w_0 := least(0.2 * n0, w_1);
  cap := greatest(5, 3 * (
    select percentile_cont(0.5) within group (order by coalesce(w.raw, 0))
    from generate_series(1, 28) back
    left join intake.day_weights w on w.company = slug and w.received_on = day_ - back)::numeric);
  scale := case when w_1 + w_0 > 0 then least(1, cap / (w_1 + w_0)) else 0 end;

  delete from intake.day_stats where company = slug and received_on = day_;
  delete from intake.day_weights where company = slug and received_on = day_;
  if w_1 + w_0 > 0 then
    insert into intake.day_weights values (slug, day_, w_1 + w_0);
  end if;

  insert into intake.day_stats
  with r as (
    select p.*, scale * case when p.tier >= 1 then 1 else w_0 / nullif(n0, 0) end as weight
    from public.reports p where p.company = slug and p.received_on = day_ and p.status = 'published'
  ),
  waits as (
    select contacted_on, jsonb_object_agg(minutes_to_human::text, w) as waits, sum(k)::integer as k
    from (select contacted_on, minutes_to_human, sum(weight) as w, count(*) as k from r
          where minutes_to_human is not null and weight > 0 group by contacted_on, minutes_to_human) m
    group by contacted_on
  )
  select slug, r.contacted_on, day_, count(*), count(*) filter (where tier >= 1),
    sum(weight), coalesce(sum(weight) filter (where tier >= 1), 0), sum(weight * rating_overall), sum(weight * ai_share),
    coalesce(sum(weight) filter (where reached_human), 0), coalesce(sum(weight) filter (where outcome = 'resolved'), 0),
    coalesce(max(waits.k), 0), coalesce((array_agg(waits.waits))[1], '{}')
  from r left join waits on waits.contacted_on = r.contacted_on
  group by r.contacted_on;
end $$;

-- Report figures for the 30 days ending on `until`. Keep in step with windowStats() in src/lib/trend.ts.
-- A figure needs 10 weighted reports of tier 1 or above, received on 7 different days.
create function intake.window_stats(slug text, until date) returns table (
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
      coalesce(sum(w1), 0) >= 10 - 1e-9 and count(distinct received_on) filter (where n1 > 0) >= 7 as enough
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

-- Rebuilds what changed. Returns the companies to publish again.
create function public.refresh_stats(max integer default 500) returns text[]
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
      set (reports, wait_minutes, quality, agent_share, agent_rate, resolved_rate) = (select w.* from intake.window_stats(s.company, s.day) w)
      where s.company = d.company and s.day >= d.day and s.day < today;
    end if;
  end loop;
  return array(select distinct unnest(done));
end $$;

/* ---------- published files ---------- */

-- Everything the site reads live: one object per company.
create function public.live_figures(slugs text[] default null, recent integer default 50) returns table (company text, body jsonb)
language sql stable security definer set search_path = '' as $$
  select c.slug, jsonb_build_object(
    'slug', c.slug, 'name', c.name, 'industry', c.industry,
    'generatedAt', now(),
    'window', (select to_jsonb(w) from intake.window_stats(c.slug, (now() at time zone 'utc')::date) w),
    'recent', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select r.id, r.contacted_on, r.request, r.channel, r.outcome, r.reached_human, r.minutes_to_human, r.ai_share,
          r.rating_overall, r.tier, r.comment_public as comment
        from public.reports r
        where r.company = c.slug and r.status = 'published'
        order by r.received_on desc, r.created_at desc limit least(live_figures.recent, 200)
      ) x), '[]'::jsonb),
    'worked', coalesce((select k.body from intake.worked k where k.company = c.slug), '[]'::jsonb))
  from public.companies c
  where live_figures.slugs is null or c.slug = any (live_figures.slugs)
$$;

-- "What worked": by request, channel and way through, over 90 days. Groups under 10 are left out.
create function intake.refresh_worked() returns void
language sql security definer set search_path = '' as $$
  insert into intake.worked as k (company, body)
  select company, jsonb_agg(to_jsonb(g) - 'company' order by g.reports desc)
  from (
    select company, request, channel, reached_by, count(*) as reports,
      round(100 * avg((outcome = 'resolved')::integer), 1) as resolved_rate,
      round(percentile_cont(0.5) within group (order by minutes_to_human)::numeric, 1) as wait_minutes
    from public.reports
    where status = 'published' and tier >= 1 and received_on >= (now() at time zone 'utc')::date - 90
    group by company, request, channel, reached_by
    having count(*) >= 10
  ) g
  group by company
  on conflict (company) do update set body = excluded.body, at = now()
$$;

/* ---------- housekeeping ---------- */

create function public.maintain() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform intake.ensure_partitions();
  delete from intake.blocked where at < now() - interval '1 year';
  delete from intake.senders where sent_at < now() - interval '90 days';
  delete from intake.comments c where c.at < now() - interval '90 days'
    and not exists (select 1 from public.reports r where r.id = c.report_id and r.comment_state = 'held');
  delete from intake.bands where received_on < (now() at time zone 'utc')::date - 90;
  delete from intake.rejects where at < now() - interval '30 days';
  delete from intake.ids where at < now() - interval '30 days';          -- longer than the queue keeps a message
  delete from intake.salts where day < (now() at time zone 'utc')::date - 3;
  delete from intake.mail_counts where hour < now() - interval '2 days';
  delete from intake.day_counts where day < (now() at time zone 'utc')::date - 120;
  perform intake.refresh_worked();
end $$;

create or replace function public.take_snapshot(facts jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  today  date := (now() at time zone 'utc')::date;
  taken  integer;
begin
  perform public.maintain();
  perform public.refresh_stats(100000);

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

/* ---------- review ---------- */

-- Held reports and held comments, oldest first, with everything that moves a score.
create function public.review_queue(ids uuid[] default null, max integer default 100) returns table (
  id uuid, company text, status text, tier smallint, contacted_on date, received_on date, request text, channel text, outcome text,
  reached_human boolean, minutes_to_human numeric, ai_share smallint, contacts smallint, total_minutes integer, cost_usd numeric,
  ratings smallint[], comment text, comment_state text, flags text[]
)
language sql stable security definer set search_path = '' as $$
  select r.id, r.company, r.status, r.tier, r.contacted_on, r.received_on, r.request, r.channel, r.outcome,
    r.reached_human, r.minutes_to_human, r.ai_share, r.contacts, r.total_minutes, r.cost_usd,
    array[r.rating_overall, r.rating_access, r.rating_speed, r.rating_resolution, r.rating_people, r.rating_automation],
    c.comment, r.comment_state, r.flags
  from public.reports r left join intake.comments c on c.report_id = r.id
  where (r.status = 'held' or (r.comment_state = 'held' and r.status <> 'rejected'))
    and (review_queue.ids is null or r.id = any (review_queue.ids))
  order by r.created_at, r.id limit least(review_queue.max, 500)
$$;

-- Publish or reject, one or many. `comments`: 'keep' shows a held comment, 'drop' removes it.
create function public.moderate(ids uuid[], action text, comments text default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  done integer;
begin
  if action is not null and action not in ('publish', 'reject') then
    raise exception 'Unknown action' using errcode = 'PT400';
  end if;
  update public.reports r set
    status = case action when 'publish' then 'published' when 'reject' then 'rejected' else r.status end,
    scored_at = coalesce(r.scored_at, now()),
    reviewed_at = now(),
    comment_public = case when r.comment_state = 'held' and comments = 'keep'
      then (select c.comment from intake.comments c where c.report_id = r.id)
      when comments = 'drop' then null else r.comment_public end,
    comment_state = case when r.comment_state = 'held' and comments = 'keep' then 'clean'
      when comments = 'drop' and r.comment_state <> 'none' then 'removed' else r.comment_state end
  where r.id = any (ids);
  get diagnostics done = row_count;
  return done;
end $$;

-- Held reports grouped by company and flag, so a wave can be handled as one.
create function public.review_summary() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'held', (select count(*) from public.reports where status = 'held'),
    'held_comments', (select count(*) from public.reports where comment_state = 'held' and status <> 'rejected'),
    'refused_day', (select count(*) from intake.rejects where at > now() - interval '1 day'),
    'mailed_day', (select coalesce(sum(n), 0) from intake.mail_counts where hour > now() - interval '24 hours'),
    'limit_day', (select mail_day from intake.limits),
    'clusters', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.held desc) from (
        select r.company, f as flag, count(*) as held, round(avg(r.rating_overall), 1) as quality
        from public.reports r, unnest(r.flags) f where r.status = 'held'
        group by r.company, f
      ) c), '[]'::jsonb)
  )
$$;

/* ---------- modeling view ---------- */

create view public.report_features with (security_invoker = true) as
select
  r.id, r.schema_version, r.company, c.industry, r.tier,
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

alter table public.reports enable row level security;
revoke all on public.reports, public.report_features from public, anon, authenticated;
grant select (
  id, schema_version, company, tier, received_on, contacted_on, contacted_hour, request, channel, ai_share, reached_human,
  minutes_to_human, reached_by, outcome, contacts, total_minutes, cost_usd, rating_overall, rating_access, rating_speed,
  rating_resolution, rating_people, rating_automation, comment_public
) on public.reports to anon, authenticated;
create policy "published reports are public" on public.reports for select to anon, authenticated using (status = 'published');
grant select, insert, update, delete on public.reports to service_role;
grant select on public.report_features to service_role;

revoke all on function
  public.ingest_batch(jsonb, jsonb), public.unmail(uuid[]), public.confirm_report(text), public.decline_report(text), public.delete_report(text),
  public.score_reports(integer), public.refresh_stats(integer), public.live_figures(text[], integer), public.maintain(), public.take_snapshot(jsonb),
  public.review_queue(uuid[], integer), public.moderate(uuid[], text, text), public.review_summary(),
  intake.ensure_partitions(date, integer), intake.ingest_one(jsonb), intake.erase(uuid), intake.recompute(text, date),
  intake.window_stats(text, date), intake.refresh_worked(), intake.stamp_and_mark(), intake.mark_dirty()
  from public, anon, authenticated;

grant execute on function public.confirm_report(text), public.decline_report(text), public.delete_report(text) to anon, authenticated, service_role;

-- The Workers. In production give a login to this role and nothing else: see docs/DATA-PROCESS.md.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'onhold_worker') then
    create role onhold_worker nologin;
  end if;
end $$;
grant usage on schema public to onhold_worker;
grant execute on function public.ingest_batch(jsonb, jsonb), public.unmail(uuid[]), public.score_reports(integer),
  public.refresh_stats(integer), public.live_figures(text[], integer), public.maintain() to onhold_worker, service_role;
grant execute on function public.review_queue(uuid[], integer), public.moderate(uuid[], text, text), public.review_summary(),
  public.take_snapshot(jsonb) to service_role;
