/*
 * History of the collector and of the curated facts. Nothing here is about a person, and none of it is public:
 * the site still reads the files in data/, which change only by reviewed pull request.
 */
create schema crawl;

create table crawl.sources (
  id          bigint generated always as identity primary key,
  company     text not null,
  url         text not null,
  every       interval not null default '7 days',
  last_run_at timestamptz,
  active      boolean not null default true,
  unique (company, url)
);

create table crawl.runs (
  id          bigint generated always as identity primary key,
  started_at  timestamptz not null default now(),
  finished_at timestamptz
);

create table crawl.observations (
  id           bigint generated always as identity primary key,
  run_id       bigint not null references crawl.runs,
  source_id    bigint not null references crawl.sources,
  fetched_at   timestamptz not null,
  outcome      text not null check (outcome in ('ok', 'blocked', 'disallowed', 'error')),
  status       integer,
  content_hash text,
  data         jsonb not null
);
create index observations_source on crawl.observations (source_id, id desc);

create table crawl.changes (
  id             bigint generated always as identity primary key,
  source_id      bigint not null references crawl.sources,
  observation_id bigint not null references crawl.observations,
  at             timestamptz not null default now(),
  field          text not null,
  added          text[] not null,
  removed        text[] not null
);

-- Each version of a company file, so that an export can join the facts as they stood on a date.
create table crawl.facts (
  company  text not null,
  from_at  timestamptz not null default now(),
  until_at timestamptz,
  hash     text not null,
  body     jsonb not null,
  primary key (company, from_at)
);
create unique index facts_current on crawl.facts (company) where until_at is null;

alter table crawl.sources enable row level security;
alter table crawl.runs enable row level security;
alter table crawl.observations enable row level security;
alter table crawl.changes enable row level security;
alter table crawl.facts enable row level security;

-- The collector's own login is made a member of this role. It can touch nothing outside this schema.
create role onhold_crawler nologin;
grant usage on schema crawl to onhold_crawler;
grant select, insert, update on all tables in schema crawl to onhold_crawler;
grant usage on all sequences in schema crawl to onhold_crawler;
create policy crawler on crawl.sources to onhold_crawler using (true) with check (true);
create policy crawler on crawl.runs to onhold_crawler using (true) with check (true);
create policy crawler on crawl.observations to onhold_crawler using (true) with check (true);
create policy crawler on crawl.changes to onhold_crawler using (true) with check (true);
create policy crawler on crawl.facts to onhold_crawler using (true) with check (true);
