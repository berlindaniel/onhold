# The data process

How facts get onto a company page, and how they stay current. Everything here is a script or a
checklist in this repo, so the process is the same whoever runs it.

```
data/companies/<slug>.json      curated facts, each with a cited source      (research, by hand or agent)
data/observed/<slug>.json       what the collector saw on the company's pages (pnpm collect)
data/public-record/<slug>.json  official complaint data                      (pnpm public-record)
data/reports/<slug>.json        consumer reports                             (GitHub issues, via workflow)
data/reports-sample/<slug>.json synthetic sample reports                     (pnpm sample-reports)
data/reports-sample/history/    older synthetic reports, trend graphs only   (pnpm sample-reports)
```

The site build reads these five layers, validates them against `pipeline/schema.ts`, and computes
every score in `src/lib/scoring.ts`. No number on the site is typed in by hand.

## The weekly loop

`.github/workflows/refresh-data.yml` runs every Monday and can be started by hand.

1. **Collect** (`pnpm collect`). For each company, fetch the `seeds` URLs in its file and extract:
   - phone numbers (from `tel:` links, schema.org data and page text, including vanity numbers)
   - sentences that look like opening hours
   - chat and contact-centre technology, by script and host fingerprints (`pipeline/lib/extract.ts`)
   - signals: live chat, virtual assistant, call back, text support, TTY, community forum
2. **Pull official data** (`pnpm public-record`). CFPB complaint aggregates for the last 12 complete
   months for every company with `datasets.cfpbCompany`. DOT figures are copied from
   `data/public-record/_dot.json` when a current report has been entered there.
3. **Validate** (`pnpm validate`). Schema, source references, one primary line per company, timezones.
4. **Drift report.** The collector compares curated numbers with what it saw:
   - `confirmed`: the number is still on the company's page
   - `NOT SEEN`: a curated number was not on any page that could be read. Check it.
   - `new number`: a `tel:` link the curated file does not list. Decide whether it belongs.
5. **Pull request.** If an extracted fact changed, the workflow opens a PR with the drift report as its body.
   A person reviews it. Merging deploys the site. Timestamps and page hashes alone do not open one.

GitHub does not start the Check workflow on pull requests opened by another workflow, so the refresh job
validates and builds the site itself before it opens one. To run the checks again on that branch, start
the Check workflow by hand from the Actions tab.

The collector never edits curated facts. It reports; a person decides.

## Collector rules

- It identifies itself with its own user agent and never imitates a browser. Set the
  `COLLECTOR_USER_AGENT` repository variable to include a contact URL for site owners.
- It obeys `robots.txt`.
- One request per host every 1.5 seconds.
- A refusal (401, 403, 429, or a challenge page) is recorded as `blocked` and left alone. The last
  successful observation is kept, with a note.
- It stores extracted observations and a short context string. Never page HTML.

Many large companies refuse automated readers. That is expected. Their pages show
"could read 0 of N" and their facts rest on sources read by a researcher.

`pnpm collect --browser` renders pages in a real browser, which helps with JavaScript-built contact
pages and sees which chat hosts a page calls. It needs `pnpm add -D playwright` and
`pnpm exec playwright install chromium`. It keeps the same rules and adds the collector token to
the browser's user agent.

## Adding a company

1. Copy `data/companies/_example.json` to `data/companies/<slug>.json`.
2. Follow [RESEARCH-BRIEF.md](RESEARCH-BRIEF.md) field by field. Every item cites a page you opened.
   `pnpm read-page <url> [pattern]` prints a page's text the way the collector reads it.
3. `pnpm validate`
4. `pnpm collect <slug>` and read the drift report. Fix anything it contradicts.
5. `pnpm public-record <slug>` if a dataset covers the company.
6. `pnpm sample-reports` if sample data is still in use (see below).
7. `pnpm dev`, read the page, open a pull request.

The research brief works as a prompt for an AI agent as written. Give the agent the brief, the
schema and the example file, and review its "could not confirm" list before merging. An agent's
output gets the same review as a person's.

## Refreshing a company by hand

Re-open each cited source, update what changed, set `checkedAt` on the file and on each source you
re-read. The validator warns when a file is more than 120 days old.

## Consumer reports

1. A visitor fills in the form at `/report/`. It opens a prefilled public GitHub issue titled `Report: ...`.
2. `.github/workflows/reports.yml` parses the issue (`pipeline/ingest-report.ts --dry-run`), labels it
   `report:pending`, and comments if a field cannot be read.
3. A maintainer reads it for private details and spam, then adds the `report:approved` label.
4. The workflow writes it to `data/reports/<slug>.json`, commits, redeploys and closes the issue.

A report carries the facts of one contact (request, channel, automation share, whether and how fast a
person was reached and by what route, outcome, contacts) and six ratings from 1 to 5, defined once in
`RATING_DIMENSIONS` in `pipeline/schema.ts`: Overall, Getting through, Speed, Result, Agents and
Automation. In the issue body each is a section headed `Rating: <name>`. Agents is `null` when no
person was reached and Automation is `null` when the automation share is 0; the validator enforces both.
The form, the issue template, the ingester, the method page and the charts all read that one list, so
adding or renaming a dimension is a change in one place plus a new template field.

The route to a person is the optional `reachedBy` field, one of the `REACHED_BY` list in
`pipeline/schema.ts` (a person answered, asked for a person, pressed a key, asked for a call back, was
handed over, another way). In the issue body it is the section `How you reached a person`. It is `null`
when no person was reached, which the validator enforces, and when the reporter left it blank. The tally
is in `data.json`.

The site shows shorter labels for these lists (`src/lib/labels.ts`). The ones in `schema.ts` are what the
issue form and the ingester match on, so do not shorten them there.

To try the parser locally without touching data:

```sh
node pipeline/ingest-report.ts --dry-run --file path/to/issue-body.md
```

## Report backend

Built and tested locally. Nothing is deployed: the live site still sends reports through GitHub issues, and
does so whenever `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_KEY` are unset at build time. GitHub reports skip steps 1 and 2
and have their own checks, listed under "Reports through GitHub".

1. The form sends the report to the `submit-report` function (`supabase/functions/`). It checks Cloudflare Turnstile
   and the email address, then calls `receive_report()`, which the public cannot call. The database checks every field
   again, applies the limits in `intake.limits`, and stores the report as `unconfirmed`.
2. The sender gets an email that lists what was reported, with a link. Confirm makes the report `pending`. "Not my
   report" deletes it and stops further mail to that address for a year. Without that it is deleted after 48 hours.
   A second report by the same person about the same company within 30 days is stored as `rejected`.
   `pnpm review-reports` lists pending reports with every value that moves a score, reasons for a closer look (below),
   and each company's waiting reports against its published ones. It also flags emails, long numbers and links in
   comments. A maintainer runs it again with `publish <id>` or `reject <id>`; flagged reports also need
   `--flagged`.
3. `pnpm snapshot`, meant to run once a day, writes one row per company to `company_snapshots`: Availability Score from the
   cited facts, and wait, quality, agent share and resolved rate from the published reports of the last 30 days.
   Earlier days are only changed when a published report is
   rejected later: its effect is taken out of them. Raise `SCORING_VERSION` when a scoring rule changes.
4. `pnpm pull-reports` copies published reports and snapshots into `data/`, and the next build shows them.

**What is stored.** One row per contact, in typed columns: company, date, hour, request, channel, automation share,
wait, access method, result, contacts, total time, fees, six ratings, comment. No name, email or address. A
separate private table holds keyed hashes of the email address and of its domain (not for big mail providers), and a
hash of the network address with a salt that changes daily. The salt is deleted after about three days and the rows after 90. The email address itself is only passed to the
mail service, which may keep its own log.

**Who can do what.** The public key can confirm a report with its link and read published reports, companies and snapshots. The
secret key can moderate and take snapshots. `pnpm test:backend` checks this.

**For modeling.** `report_features` has one row per published report with the company's figures as they stood
*before* the contact (`prior_*`), so a model cannot learn from the future. Targets: `resolved`, `minutes_to_human`,
`total_minutes`, `cost_usd`.

### Fake reports

| Measure | Rule | Defined in |
| --- | --- | --- |
| Network address | 5 reports an hour; an IPv6 /64 counts as one address | `submit-report`, `receive_report()` |
| Bot test | Turnstile, checked on the server | `submit-report` |
| One person, one report | per company per 30 days; +tags and Gmail, Proton and Fastmail variations ignored | `confirm_report()` |
| Email flooding | 3 confirmation emails per person per day; "Not my report" blocks the address | `receive_report()`, `decline_report()` |
| Site-wide limit | 300 emails an hour and 1000 a day | `intake.limits` |
| Flag: burst | 6 or more reports on a company in a day, and 3 times its daily average of published reports | `review_queue()` |
| Flag: rising volume | 20 or more in 28 days, and 3 times the published reports of the 28 days before | `review_queue()` |
| Flag: copied comment | over 60% similar to another comment from the last 90 days, rejected ones included | `confirm_report()` |
| Flag: scores do not match | overall rating 2 or more away from the mean of access, speed and resolution | `review_queue()` |
| Flag: unusual wait | 240 minutes or more, or 0 by phone | `review_queue()` |
| Flag: alias email | forwarding services such as duck.com | `submit-report` |
| Flag: shared network | 3 or more people, same company, same address, same day | `review_queue()` |
| Flag: identical extreme scores | 3 or more all-1 or all-5 reports in 7 days | `review_queue()` |
| Flag: listed company email | sent from a company's own staff domain (`pipeline/lib/staff-domains.ts`) | `receive_report()` |
| Flag: shared email domain | 3 or more people, same company, same private email domain | `review_queue()` |
| Flag: earlier report rejected | same person, any company, last 90 days | `review_queue()` |
| Flag: disposable email | public list of about 12,700 domains (CC0) | `submit-report` |
| Score minimum | 10 counted reports, received on 7 different days; sample data is shown until then | `MIN_SCORE_N`, `MIN_SCORE_DAYS`, `window_stats()` |
| Daily limit | 5 full-weight reports per company per day; more share that weight | `DAY_CAP`, `window_stats()` |

A flag is a reason to look, not proof. A patient group with many real people and mailboxes can still get reports through.

### Reports through GitHub

Used until the backend is online. `.github/workflows/reports.yml` runs `pipeline/check-issue.ts` when a report comes in
and again when a maintainer adds `report:approved`. Results are in the workflow run summary.

- Never published: a second report by the same account about the same company within 30 days, and a report edited in
  the last 10 minutes (it may not be the text the maintainer read; approve again later).
- Published only with the label `report:checked` as well: new account (under 30 days), burst, copied comment, identical
  extreme scores, several waiting reports by one account.
- An edit removes earlier approvals.

### Going online

1. **Supabase:** create a project. Then `pnpm exec supabase link` and `pnpm exec supabase db push`.
2. **Turnstile:** create a widget for the site's hostname in the Cloudflare dashboard. It gives a site key and a secret key.
3. **Resend:** verify a domain to send from and create an API key with sending access only. Set `all_day` in
   `intake.limits` below the plan's daily quota (`update intake.limits set all_day = 90;` in the SQL editor for a quota of 100).
4. **Function settings:** put `SITE_URLS`, `TURNSTILE_SECRET_KEY`, `EMAIL_HASH_KEY`, `MAIL_FROM` and `RESEND_API_KEY` in a
   git-ignored file such as `supabase/functions/.env.production`, then
   `pnpm exec supabase secrets set --env-file supabase/functions/.env.production` and
   `pnpm exec supabase functions deploy submit-report`. Make the hash key with `openssl rand -hex 32`.
5. **First snapshot:** `pnpm snapshot` with the hosted address and secret key in the environment.
6. **Check:** `pnpm check-backend https://berlindaniel.github.io/onhold/` with the hosted address and public key.
7. **GitHub:** add the repository variables `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_KEY` and `PUBLIC_TURNSTILE_SITE_KEY`, and the
   secret `SUPABASE_SECRET_KEY`. Run the deploy workflow. `backend.yml` then takes a snapshot every day.
8. **By hand:** send one report from a phone on mobile data and one from a computer. In the Supabase SQL editor,
   `select count(distinct network) from intake.senders` must give 2. If it gives 1, the rate limit sees a proxy and not the visitor.

From then on GitHub reports are no longer read. Remove `.github/ISSUE_TEMPLATE/report.yml` as well. To go back, delete the
three variables and deploy.

## Sample reports

Synthetic reports never enter the database. Until real reports exist, `data/reports-sample/` holds synthetic ones so the interface is populated.

- Generated by `pipeline/make-sample-reports.ts` from one distribution shared by every company. The
  only per-company input is a random seed taken from the slug. Every company is dealt the same mix
  of outcomes and the same share of 5s to 1s on every rating dimension, so averages match and
  differences between companies are noise. The route to a person is dealt in fixed shares too, so no
  sample suggests a trick that works at one company.
- Every record has `sample: true`. The site tags every figure built from them.
- `data/reports-sample/history/` holds the 275 days before them, from the same distribution, so that the trend graphs reach
  back one year. Nothing else reads those files, and a company's history is ignored together with its sample reports.
- A company's sample reports are ignored once 10 real reports count and came in on 7 days (`MIN_SCORE_N`, `MIN_SCORE_DAYS`). Until then its real reports are not shown.
- `pnpm sample-reports --clear` deletes them all.

## Scores

| Score | Source | Defined in |
| --- | --- | --- |
| Availability Score, 0 to 100 (`reach` in code) | curated facts only | `reach()` in `src/lib/scoring.ts` |
| Speed, Quality | reports, or sample reports | `measures()` in `src/lib/measures.ts` |
| What answers first | curated facts only | `frontDoor()` |
| Ratings and report figures | reports, or sample reports | `reportStats()` |
| Guide: agent routes | curated facts only | `personRoutes()` in `src/lib/guide.ts` |
| Guide: requests | curated facts only | `journeys()` in `src/lib/guide.ts`, from `tasks[].specs` |
| Chat menu | curated facts only | `chatOptions()` in `src/lib/guide.ts` |
| AI agent prompts | curated facts only | `prompts()` in `src/lib/prompts.ts` |
| Public record | CFPB / DOT as published | `pipeline/public-record.ts` |

Change a rule in `scoring.ts` and the method page's rubric table (`REACH_RUBRIC`) together.

## Guides

A guide is derived, never written. `personRoutes()` lists a company's documented routes to a person in
the fixed order of `ROUTE_TIERS` (direct answer, callback, phone shortcut, chat transfer, staffed channel,
main line). Each request is one entry of `tasks`. `journeys()` sorts its `specs` rows into the steps Check the terms, Send the request, Track the result
and Escalate if stuck by the words in their labels, so a new label should say what it is (deadline, fee, time). To improve a guide, improve
the facts: add a `humanRoute` and `shortcut` to a phone line (from a source), set `callback`, `frontDoor`
or `chat.humanHandoff`, or fill in a task's `path`, `specs` and `url`. Reports never reorder the routes. When real
reports keep naming a route the facts do not document, that is the cue to look for a source for it.
