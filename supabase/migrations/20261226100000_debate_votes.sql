/*
 * Answers in the AI debate. A vote comes in like a report: intake Worker (site check, rate limit, bot test), queue, here.
 *
 *   - `vote_days` holds the totals per question and day, for good. It names nobody.
 *   - `votes` holds one row an answer for 30 days, so that a repeated message counts once and one network cannot vote
 *     without end. The network is hashed with that day's salt, as for reports, and the salt is gone after three days.
 */

create table intake.votes (
  id       uuid primary key,
  topic    text not null check (topic ~ '^[a-z]{2,20}$'),
  first    boolean not null,                                -- the first of the two answers
  day      date not null,
  network  text not null
);
create index votes_network on intake.votes (network, topic);
create index votes_day on intake.votes (day);
alter table intake.votes enable row level security;

create table intake.vote_days (
  topic    text not null,
  day      date not null,
  firsts   integer not null,
  total    integer not null,
  primary key (topic, day)
);
alter table intake.vote_days enable row level security;

-- A home or an office may share one address.
alter table intake.limits add column votes_per_network_day integer not null default 10;

-- `items`: [{id, at, topic, first, address}]. The totals grow only by the rows that are new, in the same statement.
create function public.ingest_votes(items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into intake.salts (day)
  select distinct (least((i ->> 'at')::timestamptz, now()) at time zone 'utc')::date from jsonb_array_elements(items) i
  on conflict do nothing;

  with sent as (
    select distinct on (v.id) v.id, v.topic, v.first, t.day, encode(sha256(convert_to(v.address || t.salt, 'utf8')), 'hex') as network
    from jsonb_to_recordset(items) as v(id uuid, at timestamptz, topic text, first boolean, address text)
    join intake.salts t on t.day = (least(v.at, now()) at time zone 'utc')::date
    where not exists (select 1 from intake.votes o where o.id = v.id)
  ), ranked as (
    select s.*, row_number() over (partition by s.network, s.topic order by s.id)
      + (select count(*) from intake.votes o where o.network = s.network and o.topic = s.topic) as nth
    from sent s
  ), added as (
    insert into intake.votes (id, topic, first, day, network)
    select r.id, r.topic, r.first, r.day, r.network from ranked r
    where r.nth <= (select l.votes_per_network_day from intake.limits l)
    on conflict (id) do nothing
    returning topic, day, first
  )
  insert into intake.vote_days as d (topic, day, firsts, total)
  select a.topic, a.day, count(*) filter (where a.first), count(*) from added a group by a.topic, a.day order by a.topic, a.day
  on conflict (topic, day) do update set firsts = d.firsts + excluded.firsts, total = d.total + excluded.total;
end $$;

-- {topic: [[day, first answers, all answers], ...]}, oldest day first.
create function public.debate_figures() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(t.topic, t.days), '{}'::jsonb)
  from (select d.topic, jsonb_agg(jsonb_build_array(d.day, d.firsts, d.total) order by d.day) as days from intake.vote_days d group by d.topic) t
$$;

-- As before, and drops votes after 30 days.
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
  delete from intake.votes where day < today - 30;                       -- counted in vote_days, which stays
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

revoke all on function public.ingest_votes(jsonb), public.debate_figures() from public, anon, authenticated;
grant execute on function public.ingest_votes(jsonb), public.debate_figures() to onhold_worker, service_role;
