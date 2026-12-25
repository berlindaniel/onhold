/*
 * The delete code again, without the openings of the first one.
 *
 *   - It comes in through the intake Worker (site check, rate limit, bot test) and the queue. The public key cannot call it.
 *   - It works while the report is in the database: 90 days. There is no waiting list for archived reports, which anyone
 *     could fill with made-up codes.
 */

-- Empty for reports sent without a code.
alter table intake.receipts add column delete_hash text;
create index receipts_day_hash on intake.receipts (day, delete_hash) where delete_hash is not null;

-- As before, and keeps the code's hash.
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
  insert into intake.receipts (report_id, day, delete_hash) values (rid, day_, item ->> 'delete_hash');
  insert into intake.senders (report_id, network, sent_at) values (rid, net, at_);
end $$;

-- `codes`: [{day, hash}], the day a report arrived and the hash of its code. Returns the hashes that matched.
create function public.delete_by_code(codes jsonb) returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  gone  record;
  found_ text[] := '{}';
begin
  -- The receipt goes first: if the report is being archived right now, this waits and then finds nothing.
  for gone in
    delete from intake.receipts c using jsonb_to_recordset(codes) as x(day date, hash text)
    where c.day = x.day and c.delete_hash = x.hash returning c.report_id, c.delete_hash
  loop
    perform intake.erase(gone.report_id);
    found_ := found_ || gone.delete_hash;
  end loop;
  return found_;
end $$;
revoke all on function public.delete_by_code(jsonb) from public, anon, authenticated;
grant execute on function public.delete_by_code(jsonb) to onhold_worker, service_role;
