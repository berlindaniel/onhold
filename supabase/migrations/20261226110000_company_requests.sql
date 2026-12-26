/*
 * Companies people ask for. A request comes in like a report: intake Worker (site check, rate limit, bot test), queue, here.
 * One row a company, however it is spelled, with how often it was asked for and where it stands. Nothing about who asked is
 * kept. `pnpm company-requests` lists them.
 */

create table intake.company_requests (
  key       text primary key,                               -- the name's letters and digits, in lower case
  name      text not null,                                  -- as the first person wrote it
  site      text,
  requests  integer not null default 1,
  first_on  date not null,
  last_on   date not null,
  status    text not null default 'new' check (status in ('new', 'planned', 'added', 'declined'))
);
alter table intake.company_requests enable row level security;

create function intake.name_key(name text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(lower(name), '[^[:alnum:]]+', '', 'g')
$$;

-- `items`: [{id, at, name, site}].
create function public.ingest_company_requests(items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  item record;
begin
  for item in
    select x.id, (least(x.at, now()) at time zone 'utc')::date as day, x.name, nullif(x.site, '') as site, intake.name_key(x.name) as key
    from jsonb_to_recordset(items) as x(id uuid, at timestamptz, name text, site text)
    where intake.name_key(x.name) <> '' order by key, x.id
  loop
    insert into intake.ids (id) values (item.id) on conflict do nothing;
    continue when not found;                                 -- already taken in
    insert into intake.company_requests as c (key, name, site, first_on, last_on)
    values (item.key, item.name, item.site, item.day, item.day)
    on conflict (key) do update set requests = c.requests + 1, last_on = greatest(c.last_on, excluded.last_on), site = coalesce(c.site, excluded.site);
  end loop;
end $$;

-- For maintainers: the most wanted first.
create function public.company_requests(state text default null)
returns table (name text, site text, requests integer, first_on date, last_on date, status text)
language sql stable security definer set search_path = '' as $$
  select c.name, c.site, c.requests, c.first_on, c.last_on, c.status from intake.company_requests c
  where state is null or c.status = state order by c.requests desc, c.last_on desc, c.name
$$;

-- Returns the names it found.
create function public.mark_company_requests(names text[], state text) returns text[]
language sql security definer set search_path = '' as $$
  with marked as (
    update intake.company_requests c set status = state
    where c.key in (select intake.name_key(n) from unnest(names) n) returning c.name
  )
  select coalesce(array_agg(m.name order by m.name), '{}') from marked m
$$;

revoke all on function public.ingest_company_requests(jsonb), public.company_requests(text), public.mark_company_requests(text[], text)
  from public, anon, authenticated;
grant execute on function public.ingest_company_requests(jsonb) to onhold_worker, service_role;
grant execute on function public.company_requests(text), public.mark_company_requests(text[], text) to service_role;
