# Architecture

How Onhold is put together and why. How to operate it is in [DATA-PROCESS.md](DATA-PROCESS.md).

**Status: in production at `onhold.fyi` since 2026-12-24.** The export job and the crawl history are built and not yet
switched on.

## Overview

```
site (Astro, static files on Cloudflare)
  │ POST /v1/drafts   a told story ──► intake Worker ──► Claude ──► a filled-in form, back to the visitor
  │ POST /v1/reports, /v1/votes, /v1/requests
  ▼
intake Worker ──► queue onhold-reports ──► consumer Worker ──► Postgres (Supabase, via Hyperdrive)
                     └► onhold-reports-dead ──► (same) ────────────┤
                                                                   │ every minute: score, roll up
site ◄── GET v1/*.json ── jobs Worker ◄── R2 onhold-public ◄───────┤
                                                                   │ after 90 days
                                         R2 onhold-archive (private) ◄┘

collector (GitHub Actions) ──► crawl schema ──► candidate facts ──► pull request to data/companies
export job (private host)  ──► export views  ──► JSONL + Parquet + manifest ──► R2 onhold-exports (private)
```

| Choice | Reason |
| --- | --- |
| Static site, figures fetched as files | Page views never reach the database |
| Site on Cloudflare too | One domain and one dashboard. Requests for static files are free and unlimited |
| Queue in front of the database | A burst or a database outage delays reports and does not lose them |
| Set-based batches, no global lock | One connection per batch of 100 |
| Hyperdrive's query cache is off | It answers a repeated query from memory for a minute. The jobs Worker repeats its queries every minute and needs each one to run |
| No sign-in, email or confirmation | A form anyone can send. The bot test, held flags and daily cap guard the figures. Mail would also have been most of the cost |
| Reports leave the database after 90 days | Its size follows traffic, not age |
| A told story is stored nowhere | It holds more private detail than a report. The visitor sends the form it fills in, not the story |
| Curated facts stay in git | Every change to a cited fact is reviewed |
| Reports stay out of git | A deleted report cannot be removed from public history |

### Addresses

| Address | Serves | Set in |
| --- | --- | --- |
| `onhold.fyi`, `www.onhold.fyi` | the site: `dist/` as static files, no code | `wrangler.jsonc` |
| `api.onhold.fyi` | intake Worker | `workers/intake/wrangler.jsonc` |
| `live.onhold.fyi` | jobs Worker: published figures | `workers/jobs/wrangler.jsonc` |

After each build, `pipeline/previews.ts` photographs the pages under `dist/preview/` with the runner's own Chrome and leaves only the
pictures, which links to the site show when they are shared.

Cloudflare creates the DNS records and certificates when each one is deployed. Intake accepts reports only from the two
site addresses (`SITE_URLS`). GitHub keeps the code, the scheduled jobs and correction issues, and publishes the site on
every push to `main`. The Workers are deployed by hand. When a change adds to what the form sends (`shared/report.ts`), deploy
intake before merging: the site goes out by itself, and an older intake refuses what it does not know.

## A report, start to finish

1. **Intake** (`workers/intake/`). Origin check, rate limit (10 a minute per network), schema check
   (`shared/report.ts`), Turnstile. Comments are redacted and fingerprinted (`shared/comment.ts`). The network
   address is encrypted with a key that only the two Workers hold (`shared/message.ts`). Answers 202 once queued. It has no
   database access. The browser chooses the report id, so a retry stores one report.
2. **Consumer** (`workers/consumer/`). Takes up to 100 messages, calls `ingest_batch()`.
   A bad row is written to `intake.rejects` without its content and does not fail the batch. A message that keeps failing
   for ten minutes goes to `onhold-reports-dead`. The same Worker tries it there every three hours for twelve days, so a long
   outage delays reports, votes, requests and deletions and does not lose them. A delete code that matches nothing takes the
   same way, since its report may still be on it.
3. **Scoring** (`score_reports()`, run by the jobs Worker). Adds flags, then publishes the report or holds it for a person.
4. **Rollups** (`refresh_stats()`). Recomputes only the company-days that changed, into `intake.day_stats`.
5. **Publishing.** The jobs Worker writes `v1/companies.json` and `v1/companies/<slug>.json` to R2, cached for 60 seconds.
   The company page shows them in "Last 30 days" beside the figures built into the page, and reads them again every minute
   while it is in view (`src/scripts/feed.ts`).
6. **Archive** (`archive_lot()`, run by the jobs Worker). After 90 days a report leaves the database for a gzipped JSONL
   file in `onhold-archive`, one file per day, or several for a busy day. Reports waiting for a decision stay. Rollups stay.
7. **Deletion by the reporter.** The receipt shows a code once: the day of receipt and 256 random bits made in the browser
   (`shared/delete-code.ts`). `/delete/` sends it to `POST /v1/deletions` on the intake Worker, behind the same site check,
   rate limit and bot test as a report. The consumer calls `delete_by_code()`. Only the code's hash is stored, and the
   answer does not say whether a code matched. A code ends after 90 days, when its report is archived: a list of codes
   waiting for the archive could be filled by anyone.
8. **Removal by a maintainer**, on request: `select intake.erase('<report id>')`. An archived report is a line in
   `reports/<day>/`, in the file named after the first digits of its id, or `all`. Nothing proves who sent a report
   except its code, so a company asking for a removal is not a reason to do it.

### Votes in the AI debate

An answer goes to `POST /v1/votes` (`shared/vote.ts`) and takes the way of a report: site check, a rate limit of its own (20 a
minute per network), bot test, queue, `ingest_votes()`. The browser chooses the vote's id, so a retry counts once.

- `intake.vote_days` holds the totals per question and day, for good. `intake.votes` holds one row an answer for 30 days, to
  spot repeats: at most 10 answers per question, network and day (`intake.limits.votes_per_network_day`). The network is a
  salted hash, as for reports.
- The jobs Worker writes `v1/debate.json`, `{question: [[day, first answers, all answers], ...]}`, when it has changed.
- The site works out the line (`src/lib/poll.ts`). The survey counts as 100 answers given on the first day. Every answer loses
  weight evenly and drops out after 270 days (`MAX_AGE`). If that leaves less than 100 answers' worth (`ENOUGH`), older ones fill
  the gap, the newest of them first. Each day on the line is worked out as of that day, so the past doesn't change. The stored daily
  totals are raw, so none of these numbers needs a change to the data.

### Time to file a report

The form adds up the time between taps and keys, a pause counting as a minute at most, and sends the seconds with the report.
`ingest_batch()` adds them to `intake.filing_days` (reports and seconds per day) when the report is stored, and leaves out times
under 20 seconds or over an hour. The time of a single report is not kept. The jobs Worker publishes `filing_time()` as
`v1/filing.json`: the last 90 days, or all time while those hold fewer than 10 reports. The home page shows an estimate until
there are 10 (`src/lib/filing.ts`).

### Requests for a company

`/request/` sends a name and maybe a website to `POST /v1/requests` (`shared/request.ts`), with the same checks as a report.
`ingest_company_requests()` keeps one row a company in `intake.company_requests`, however the name is spelled, with how often it
was asked for and where it stands (new, planned, added, declined). Nothing about who asked is kept.

### Telling the story instead

The visitor speaks or types a story, and `POST /v1/drafts` on the intake Worker returns a filled-in form for them to check.
Nothing is queued or stored. The same site check and bot test apply, with a rate limit of its own (4 a minute per network).

- **Speech** becomes text in the visitor's browser. Onhold never gets sound. Without speech support the box takes typing.
- **Before the model**, `tidy()` in `shared/draft.ts` masks phone, card, account and social security numbers and email addresses.
- **The model** (`workers/intake/draft.ts`) gets seven short skills (`workers/intake/skills/`), one for each part of the form, and
  the company list, which it reads from `names.json` on the site so that a new company needs no Worker deploy.
- **After the model**, `settle()` trusts nothing. An answer must quote words that are in the story, the numbers and days in
  the quote must match the answer (`shared/spoken.ts`), and the value must pass the report schema. The rest is dropped.
- **The comment** is put together from the visitor's own sentences. The model picks them and cannot write one.
- **The visitor** sees every answer beside the words it came from. Anything worked out and not said, such as stars, waits for a tap.

Off until `PUBLIC_DICTATION` is `on` for the site build and the Worker has an `ANTHROPIC_API_KEY`: deploy the Worker first.
A draft costs about $0.001. The hard stop is a monthly limit on the key's own workspace in the Claude Console; when it
is reached, drafts fail and the form still works by hand.

### Weights

- Every published report weighs 1.
- A day weighs at most the larger of 5 and three times the median day of the 28 before it.
- A score needs 10 reports received on 7 different days.

These are defined twice, in `intake.recompute()` and in `dayWeights()` in `src/lib/scoring.ts`. A test compares them.
Change both together and raise `SCORING_VERSION`.

The page of a company shows report figures from the first daily snapshot that has them. Until then it leads with the Availability Score.
The industry trends on `/ai-vs-human/` average the same daily snapshots (`src/lib/industry.ts`). An industry has no line until 3 of its companies have report figures.

## Collection

`pipeline/collect.ts` reads each company's seed pages under fixed rules (`pipeline/lib/fetch.ts`): an honest user agent,
robots.txt obeyed, spaced requests, a refusal left alone, no HTML stored. A page that comes back without text is read
again in a browser (`pipeline/lib/browser.ts`, by the same rules). With `--db` it also keeps history in the `crawl`
schema: sources and how often they are due, runs, observations and changes. The site build still reads the latest
reading from `data/observed/`.

A company enters the database through the daily snapshot, which adds every file in `data/companies/`. Until then a report
about it is set aside. Its industry must be one the check on `public.companies` lists, so the migration for a new industry
goes to production before the first company of that industry is merged.

`pipeline/propose-facts.ts` asks Claude for candidate facts and keeps only those whose quote is on the page. It writes a
checklist to `data/candidates/` (not committed). A person edits `data/companies/`. `pipeline/load-facts.ts` records each
version of those files in `crawl.facts`.

## Data products

The `export` schema holds views only. `pipeline/export.ts` builds one release from one database snapshot.

| Dataset | One row | Rule |
| --- | --- | --- |
| `company_day` | company and day | from the rollups; days under 20 reports left out |
| `support_flows` | version of a company's facts | all |
| `report_rows` | report | reporter agreed to sale |
| `training` | report with prior company figures | reporter agreed to model training |

Report rows carry a random id, the week instead of the date, part of day instead of the hour, a cost band and the
redacted comment. `prior_*` figures come from before the week of the contact, and rows are split by time. Each release
has a manifest (schema and scoring versions, consent versions, row counts, file hashes) and a data card. Reports older
than 90 days are read from the archive, and a release that would miss them is refused.
A deleted report is absent from later releases, and `export.rows` records which releases held it.

The report form does not ask for model training or sale yet (`ASKS_DATA_USE` in `src/lib/backend.ts`), so `report_rows`
and `training` stay empty until the wording has had a legal review and the switch is on.

Buyers get data only. A purchase never changes a score, a weight or a moderation decision.

## Data stores

| Where | Holds | Public |
| --- | --- | --- |
| `public.reports` (monthly partitions) | one row per report, no identity | published rows, some columns |
| `intake` schema | salted network hashes, raw comments, receipts, rollups, votes, company requests, thresholds | no |
| `crawl` schema | collector history and fact versions | no |
| `export` schema | views, release log, export ids | no |
| R2 `onhold-public` | published company files | through the jobs Worker |
| R2 `onhold-archive` | reports older than 90 days, without network hash or raw comment | no |
| R2 `onhold-exports` | releases | no |
| `data/` in git | curated facts, latest observations, public record, daily snapshots | yes |

Retention: reports 90 days in the database, then the archive; network hashes 90 days, raw comments 90 days (longer while held for review), network salts about three days,
refused rows and single votes 30 days. Daily totals of reports (`intake.day_stats`), daily snapshots (`company_snapshots`) and daily
totals of votes and of filing time stay for good, so graphs keep their history when the rows behind them go.

## Access

| Role | May |
| --- | --- |
| anonymous (public key) | read published columns |
| `onhold_worker` | ingest reports, votes and company requests, delete by code, score, roll up, read live figures, archive, housekeeping |
| `onhold_crawler` | read and write `crawl` |
| `onhold_export` | read the three export views, record a release |
| secret key | moderate, take snapshots, read and mark company requests |

## Capacity

Design target: 5 million reports a day, about 60 a second on average and 600 at peak.

Measured on one laptop with `pipeline/bench-db.ts`, database only, 300,000 reports on one day: ingest about 34,000 a
second, scoring about 16,000 a second, and about 1.7 KB of disk per report with its indexes and private rows.

Measured on the live system on 2026-12-28, from one computer in the US:

| What | Load | Result |
| --- | --- | --- |
| Site pages | 3,000 requests, 100 at once | about 600 a second, median 0.15 s, 95% within 0.26 s, no errors |
| Live figures (`live.onhold.fyi`) | 3,000 requests, 100 at once | about 980 a second, median 0.10 s, 95% within 0.13 s, no errors |
| Invalid reports to intake | 500 requests, 50 at once | all refused: 480 by the rate limit, 20 by the schema check |
| Database intake | 8,000 random reports for 5 made-up companies, 4 writers, batches of 100 | stored in about 5 s, none refused |
| Scoring and publishing (jobs Worker) | the same 8,000 | in the live figures about 20 s after the start; site pages stayed at a median of 0.04 s |

The request rates are what one computer could send, not a ceiling. The database grew by about 10 MB, or 1.2 KB a report; these reports
had fewer comments and private rows than real ones. The reports went straight to `ingest_batch()`, because the bot test keeps a script out of
the form. So Turnstile, the queue and the consumer Worker have **not** been load tested.

### Cost a month

From list prices of 2026-12-24 and the measurements above. The largest database size needed is an estimate.

| Traffic | Cloudflare | Supabase | Total |
| --- | --- | --- | --- |
| Launch, up to some thousands of reports a day | $5 | $0 to 25 | $5 to 30 |
| 5 million visits and 100,000 reports a day | $54 | $31 | about $85 |
| 5 million reports a day | $280 | $520 | about $800 |

The last row assumes Worker logs are sampled (`observability.head_sampling_rate`, about 0.01 at that size).

## Email

`support@onhold.fyi` is the only address. Cloudflare Email Routing forwards it to the owner's inbox, and replies come from that inbox.
`pnpm exec wrangler email routing rules list onhold.fyi` shows the rule. Turning routing off removes the domain's mail records, so take the
address off the site first (`SUPPORT_EMAIL` in `src/lib/data.ts`).

## Not built yet

- Backups of the database. `supabase backups list` showed none on 2026-12-26. Daily snapshots, vote totals and archived reports
  also exist outside it; reports of the last 90 days, rollups and company requests don't.
- Load test of the queue and the consumer Worker. The rest of the hosted system was tested on 2026-12-28 (see Capacity).
- A scheduled host for the export job.
- Legal review of the privacy notice, terms and data sale before commercial consent is collected.

## Keeping this document current

The inventory below is generated: `pnpm docs:update`. A pre-commit hook (`.githooks/pre-commit`, installed by
`pnpm install`) refreshes it, and stops a commit that adds, removes or renames a Worker, migration, workflow or shared
module, or edits a Worker's configuration, without a change to the text above. If the text needs no change, commit with
`DOCS_OK=1 git commit ...`. CI fails on a stale inventory.

## Inventory

<!-- inventory:start -->
<!-- Written by pipeline/docs.ts. Do not edit by hand. -->

### Workers

| Worker | What it is |
| --- | --- |
| `workers/consumer` | Takes reports off the queue in batches and stores them, deletes reports by their delete code, counts votes in the AI debate, and keeps the companies people ask for. (reads `onhold-reports`, reads `onhold-reports-dead`, database) |
| `workers/intake` | The only way a report gets in, POST /v1/reports, the way its sender takes it out, POST /v1/deletions, the help with filling it in, POST /v1/drafts, the way an answer to the AI debate gets in, POST /v1/votes, and the way to ask for a company, POST /v1/requests. (`api.onhold.fyi`, writes `onhold-reports`) |
| `workers/jobs` | Every minute: score new reports, rebuild the figures that changed, write the files the site reads, and move reports older than 90 days to the archive. (`live.onhold.fyi`, cron `* * * * *`, cron `23 3 * * *`, R2 `onhold-public`, R2 `onhold-archive`, database) |

### Shared code

| File | What it is |
| --- | --- |
| `shared/comment.ts` | What happens to a comment before it is stored: invisible characters go, contact details are blanked, and anything that may still name a person is held for a reviewer. |
| `shared/delete-code.ts` | The day the report was received, and the secret its sender made: 20261224-<64 hex digits>. |
| `shared/draft.ts` | A told story turned into report answers: what the form sends, what the model may answer, and the check between them. |
| `shared/message.ts` | The queue messages, and the sealing of its private part. |
| `shared/report.ts` | What the report form sends. |
| `shared/request.ts` | A company someone wants on Onhold. |
| `shared/spoken.ts` | Reads the numbers in spoken words, to check a proposed answer against the quote it rests on: "an hour and a half" can be 90 minutes and cannot be 900. |
| `shared/vote.ts` | One answer in the AI debate, as the site sends it. |

### Database migrations

| File | What it is |
| --- | --- |
| `supabase/migrations/20261223190000_reports_and_snapshots.sql` | Onhold backend: customer reports, moderation, daily company snapshots. |
| `supabase/migrations/20261223200000_report_integrity.sql` | Protection against fake reports. |
| `supabase/migrations/20261223210000_intake_hardening.sql` | Closes ways around the fake report checks. |
| `supabase/migrations/20261224090000_scalable_intake.sql` | Intake and figures for millions of reports a day. |
| `supabase/migrations/20261224100000_crawl.sql` | History of the collector and of the curated facts. |
| `supabase/migrations/20261224110000_export.sql` | Data products. |
| `supabase/migrations/20261224120000_scoring_speed.sql` | Scoring keeps its speed on a busy day. |
| `supabase/migrations/20261224130000_one_report_and_archive.sql` | One kind of report, and an archive. |
| `supabase/migrations/20261224140000_no_delete_code.sql` | No delete code. |
| `supabase/migrations/20261224150000_more_industries.sql` | Insurance, utilities and travel. |
| `supabase/migrations/20261225100000_delete_code.sql` | The delete code again, without the openings of the first one. |
| `supabase/migrations/20261226100000_debate_votes.sql` | Answers in the AI debate. |
| `supabase/migrations/20261226110000_company_requests.sql` | Companies people ask for. |
| `supabase/migrations/20261226120000_filing_time.sql` | How long people take to fill in a report, for the average on the home page. |
| `supabase/migrations/20261226130000_nps.sql` | NPS: how likely people are to recommend a company, from 0 to 10. |

### Pipeline scripts

| Script | What it is |
| --- | --- |
| `pipeline/bench-db.ts` | How fast the local database takes in, scores and sums reports. |
| `pipeline/check-backend.ts` | Check a hosted backend before and after going live. |
| `pipeline/check-issue.ts` | Look for signs of fake reporting in a report sent as a GitHub issue. |
| `pipeline/check-steps.ts` | Reads the pages behind the tap-by-tap guides again and lists every button name that is no longer on its page. |
| `pipeline/collect.ts` | Collector: fetch each company's seed pages and record what is on them. |
| `pipeline/company-requests.ts` | The companies people asked for on /request/, the most wanted first. |
| `pipeline/db-env.ts` | Settings for the local backend. |
| `pipeline/docs.ts` | Keeps docs/ARCHITECTURE.md in step with the code. |
| `pipeline/export.ts` | Builds one release of the data products: JSONL and Parquet files, a manifest and a data card. |
| `pipeline/ingest-report.ts` | Turn one GitHub issue (opened from the site's report form or the issue template) into a Report in data/reports/<slug>.json. |
| `pipeline/load-facts.ts` | Copies the curated company files into crawl.facts, one row per version. |
| `pipeline/previews.ts` | Draws the picture beside every shared link: photographs the pages under dist/preview/ and leaves only the pictures. |
| `pipeline/propose-facts.ts` | Asks Claude for candidate facts on each company's seed pages. |
| `pipeline/public-record.ts` | Official datasets -> data/public-record/<slug>.json |
| `pipeline/pull-reports.ts` | Copy published reports and daily snapshots from the database into data/, where the site build reads them. |
| `pipeline/read-page.ts` | Read one page the way the collector does and print its text, so a researcher can quote facts from pages that refuse ordinary fetch tools but allow an honest crawler. |
| `pipeline/review-reports.ts` | Moderate reports the automatic checks held. |
| `pipeline/schema.ts` | Source of truth for every data file under data/. |
| `pipeline/snapshot.ts` | Take today's snapshot of every company: scores from the cited facts (computed here, by the site's own code) and 30-day report figures (computed in the database). |
| `pipeline/validate.ts` | Validate every data file against pipeline/schema.ts and the cross-file rules the schema cannot express. |
| `pipeline/watch-backend.ts` | Is anything on the backend waiting for a person? The daily watch (.github/workflows/watch.yml) runs this and keeps one GitHub issue open while something is. |

### Workflows

| File | What it is |
| --- | --- |
| `.github/workflows/backend.yml` | Daily snapshot |
| `.github/workflows/ci.yml` | Check |
| `.github/workflows/crawl.yml` | Crawl history |
| `.github/workflows/deploy.yml` | Deploy site |
| `.github/workflows/refresh-data.yml` | Refresh data |
| `.github/workflows/reports.yml` | Reports |
| `.github/workflows/watch.yml` | Backend watch |

<!-- inventory:end -->
