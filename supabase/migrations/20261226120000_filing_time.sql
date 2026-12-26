/*
 * How long people take to fill in a report, for the average on the home page. The form sends the seconds along with the
 * report. Only totals per day are kept, never the time of one report.
 */

create table intake.filing_days (
  day      date primary key,
  reports  integer not null,
  seconds  bigint not null
);
alter table intake.filing_days enable row level security;

-- As before, and adds up the time of the reports that are new.
create or replace function public.ingest_batch(items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  item   jsonb;
  fresh  uuid[];
begin
  insert into intake.salts (day)
  select distinct (least((i ->> 'created_at')::timestamptz, now()) at time zone 'utc')::date from jsonb_array_elements(items) i
  on conflict do nothing;

  select array_agg(distinct (i ->> 'id')::uuid) into fresh from jsonb_array_elements(items) i
  where not exists (select 1 from intake.ids d where d.id = (i ->> 'id')::uuid);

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

  -- Only reports that were stored. Nobody answers every question in under 20 seconds.
  insert into intake.filing_days as f (day, reports, seconds)
  select t.day, count(*), sum(t.seconds) from (
    select distinct on (s.report_id) (s.sent_at at time zone 'utc')::date as day,
      case when jsonb_typeof(i -> 'seconds') = 'number' then (i ->> 'seconds')::numeric end as seconds
    from jsonb_array_elements(items) i join intake.senders s on s.report_id = (i ->> 'id')::uuid
    where s.report_id = any (fresh)
  ) t where t.seconds between 20 and 3600 group by t.day order by t.day
  on conflict (day) do update set reports = f.reports + excluded.reports, seconds = f.seconds + excluded.seconds;
end $$;

-- {reports, seconds} of the last 90 days, or of all time while those hold fewer than 10.
create function public.filing_time() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when t.recent >= 10 then jsonb_build_object('reports', t.recent, 'seconds', t.recent_seconds)
    else jsonb_build_object('reports', t.reports, 'seconds', t.seconds) end
  from (
    select coalesce(sum(f.reports), 0) as reports, coalesce(sum(f.seconds), 0) as seconds,
      coalesce(sum(f.reports) filter (where f.day > current_date - 90), 0) as recent,
      coalesce(sum(f.seconds) filter (where f.day > current_date - 90), 0) as recent_seconds
    from intake.filing_days f
  ) t
$$;

revoke all on function public.filing_time() from public, anon, authenticated;
grant execute on function public.filing_time() to onhold_worker, service_role;
