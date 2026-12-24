/*
 * No delete code.
 *
 * A report holds no identity, and a code shown once would hardly ever be used. A maintainer removes a report on request:
 *
 *   select intake.erase('<report id>');
 *
 * The archive splits a busy day by the first digits of the report id, not of the code's hash.
 */

drop function public.delete_report(text);
drop function public.late_deletions(integer);
drop function public.late_deletions_done(date, text[], jsonb);
drop table intake.late_deletions;

-- What is left of a receipt: the day a report arrived, until it is archived.
drop index intake.receipts_day_hash;
alter table intake.receipts drop column delete_hash;
create index receipts_day on intake.receipts (day, report_id);

-- As before, without the code.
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
  insert into intake.receipts (report_id, day) values (rid, day_);
  insert into intake.senders (report_id, network, sent_at) values (rid, net, at_);
end $$;

-- As before, with files split by report id.
create or replace function public.archive_lot() returns table (day date, part text, lines text)
language plpgsql security definer set search_path = '' set enable_seqscan = off as $$
declare
  today  date := (now() at time zone 'utc')::date;
  d      date;
  p      text;
  size   smallint;
  ids    uuid[];
begin
  select c.day, c.report_id::text into d, p
  from intake.receipts c join public.reports r on r.id = c.report_id
  where c.day < today - 90 and r.status in ('published', 'rejected') and r.comment_state <> 'held'
  order by c.day, c.report_id limit 1;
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
  -- The lock: a removal by a maintainer waits for this, or this for it.
  select array_agg(c.report_id) into ids from (
    select x.report_id from intake.receipts x
    where x.day = d and x.report_id between rpad(p, 32, '0')::uuid and rpad(p, 32, 'f')::uuid for update) c;
  drop table if exists lot;
  create temp table lot on commit drop as
    select r.id, r.status = 'published' and (r.consent_model or r.consent_commercial) as agreed,
      to_jsonb(r) - array['comment_hash', 'scored_at', 'reviewed_at', 'extreme'] as report
    from public.reports r
    where r.id = any (ids) and r.status in ('published', 'rejected') and r.comment_state <> 'held';
  ids := array(select l.id from lot l);

  insert into export.rows (report_id, first_release, last_release)
  select l.id, n.next, n.next from lot l, (select coalesce(max(r.id), 0) + 1 as next from export.releases r) n where l.agreed
  on conflict (report_id) do nothing;

  return query
  select d, coalesce(nullif(p, ''), 'all'), string_agg((l.report || jsonb_build_object(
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
