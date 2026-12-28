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
pages and sees which chat hosts a page calls. `--render-empty` does so only for pages that come back without
text; the weekly job uses it. Both need `pnpm exec playwright install chromium`, keep the same rules and add the
collector token to the browser's user agent.

## Which companies

A company is listed when all of these hold:

1. It sells to US consumers and is still open to customers.
2. It is named in the latest [ACSI](https://theacsi.com/) study for its industry, or it is a large national brand chosen by hand
   (Allegiant, American Express, Discover, Synchrony, PayPal, Cash App, Venmo, Microsoft, DoorDash and Amtrak).
3. It has its own support. A brand whose customers call the parent company's number gets no page of its own.

Industries are seeded in this order: airlines, telecom, banking and retail and tech first, then insurance, utilities and other
travel. A new industry also needs its value in `Industry` (`pipeline/schema.ts`), `INDUSTRIES` (`src/lib/data.ts`) and `REGULATOR`
(`src/lib/guide.ts`), and a migration for the check on `companies.industry`. Apply the migration before merging the first
company of that industry, or the daily snapshot fails.

Left out on purpose: Spirit Airlines stopped flying on 2026-05-02. Sun Country belongs to Allegiant but still has its own
support; it is a candidate.

Two main phone numbers were supplied by a person, because the company's own page does not allow automated readers:
UnitedHealthcare's, from uhc.com/contact-us, and Netflix's, which also rests on a guide that quotes Netflix's sign-in help page.
The weekly refresh cannot confirm either one, so look at both by eye now and then.

A utility is listed under the name on the customer's bill, so Exelon's Chicago company is ComEd and Southern Company's Atlanta one is
Georgia Power. A utility that uses different phone numbers by state gets one phone line per state and purpose, with the state in the
label. The site prints a line's label and never its `frontDoorNote`, so an outage or gas leak number must be a line of its own.

When a company closes, merges its support into another or changes its name, edit or remove its file in a pull request that cites
the announcement. The ones to watch: Cox (bought by Charter in August 2026), Discover (moving to Capital One through early 2027),
Duke Energy (plans to combine its Carolinas and Progress utilities on 2027-01-01, so their phone numbers may change) and Dominion
Energy (sale to NextEra expected to close in the second half of 2027).

## Companies people ask for

```sh
pnpm company-requests                          # new requests, the most wanted first (--all for every one)
pnpm company-requests planned "Acme Air"       # or added, declined, new; add --dry-run to change nothing
```

The requests come from `/request/` and sit in `intake.company_requests`. For the hosted database, set its address and secret key as for
`pnpm snapshot`. The three rules above still decide what is listed.

## Adding a company

1. Copy `data/companies/_example.json` to `data/companies/<slug>.json`.
2. Follow [RESEARCH-BRIEF.md](RESEARCH-BRIEF.md) field by field. Every item cites a page you opened.
   `pnpm read-page <url> [pattern]` prints a page's text the way the collector reads it.
3. `pnpm validate`
4. `pnpm collect <slug>` and read the drift report. Fix anything it contradicts.
5. `pnpm public-record <slug>` if a dataset covers the company.
6. `pnpm sample-reports` if sample data is still in use (see below).
7. Add a logo and its row in `src/assets/logos/SOURCES.md`. Without one the site shows the first letter of the name.
8. `pnpm dev`, read the page, open a pull request.

Put `humanRoute` on a line only if it helps any caller. The guide ranks such a line above the main number, so a
route on a specialised line (disability, fraud, store issues) belongs in `frontDoorNote`.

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

In production since 2026-12-24. A site built without `PUBLIC_INTAKE_URL` and `PUBLIC_TURNSTILE_SITE_KEY` sends reports
through GitHub issues instead. The design is in
[ARCHITECTURE.md](ARCHITECTURE.md).

### Running it locally

Needs Docker.

```sh
pnpm db:start            # database and API; writes the local settings files
pnpm snapshot            # add companies and record today's figures
pnpm workers:dev         # intake and consumer Workers on :8787
pnpm workers:jobs        # jobs Worker on :8788; run its cron with: curl "localhost:8788/__scheduled?cron=*+*+*+*+*"
pnpm dev                 # the report form now submits to the local backend
pnpm test:backend        # needs db:start, workers:dev and workers:jobs
```

### Watch

`.github/workflows/watch.yml` looks every hour for work that waits for a person, and checks the live backend every day at 14:07 UTC. Both
run by hand from the Actions tab.

- It opens one GitHub issue, assigned to the owner, while something needs a person: reports to review, reports the database
  refused, or new company requests. The issue closes by itself on the next run after the work is done. For company requests that
  means marking them planned, added or declined. The repository is public, so the issue never says how many or which.
- When another kind of work joins an open issue, a comment says so, and GitHub mails the owner again.
- It fails, and GitHub mails the owner, when the live backend doesn't answer as it should (`pnpm check-backend`) or reports wait more
  than 30 minutes to be scored.

`pnpm watch-backend` answers the same question on your computer, with the settings `pnpm review-reports` uses.

### Moderating

Most reports publish on their own. `pnpm review-reports` lists the held ones, their flags and the flagged waves.
`publish` or `reject` take report ids, or `--company` with `--flag` for a whole wave. `--keep-comment` and
`--drop-comment` decide comments the redactor was unsure of. Add `--dry-run` to see what would change.

**On a day with many visitors** (a post that spreads, a news story), a wave of honest reports can look like a campaign and be held:

1. The watch issue says that reports are waiting. `pnpm review-reports` shows the waves first, by company and flag.
2. Read a sample of the wave. Honest reports differ in day, request, wait and wording. A campaign repeats itself.
3. Publish or reject the wave with `--company` and `--flag`, first with `--dry-run`. Decide the odd ones by id.
4. Come back while the wave lasts. A held report counts from the moment it is published, and the site redeploys once a day after
   the snapshot. For the home page sooner, run the Daily snapshot workflow by hand.

Redaction is by rules. It removes emails, links, numbers and codes, and holds text that looks like a name. It can miss
a name, so read a sample of published comments.

### Figures over time

`pnpm snapshot`, once a day, writes one row per company to `company_snapshots`: Availability Score from the cited facts, and
report figures for the last 30 days. It also runs housekeeping. `backend.yml` commits only these snapshots;
reports never enter the repository. Raise `SCORING_VERSION` when a scoring rule changes.

### Fake reports

| Measure | Rule |
| --- | --- |
| Rate limit | 10 requests a minute per network at intake; 30 reports an hour per address in the database (IPv6 /64 as one) |
| Bot test | Turnstile, checked on the server |
| Weight | every report 1; a day is capped against the company's usual volume |
| Held | burst, rising volume, copied or near-copied comment, shared network, identical extreme scores |
| Recorded only | scores that do not match, unusual wait: honest reports raise these often |
| Score minimum | 10 reports received on 7 different days |

Votes in the AI debate: 20 a minute per network at intake, the bot test, and 10 per question, network and day in the database.

The volume thresholds are ratios to the company's own usual traffic, in `intake.thresholds`. The committed values are
starting points: tune the hosted copy with SQL so that the live values are not public. A flag is a reason to look, not
proof.

### Reports through GitHub

Only used when the backend settings are not set. `.github/workflows/reports.yml` runs `pipeline/check-issue.ts` when a report comes in
and again when a maintainer adds `report:approved`. Results are in the workflow run summary.

- Never published: a second report by the same account about the same company within 30 days, and a report edited in
  the last 10 minutes (it may not be the text the maintainer read; approve again later).
- Published only with the label `report:checked` as well: new account (under 30 days), burst, copied comment, identical
  extreme scores, several waiting reports by one account.
- An edit removes earlier approvals.

### Going online

Done on 2026-12-24, with the `workers` login only. For a new project:

1. **Domain:** `onhold.fyi` active in the same Cloudflare account.
2. **Supabase:** create a project, then `pnpm exec supabase link` and `pnpm exec supabase db push`. In the SQL editor,
   make one login per job: `create role workers login password '...' in role onhold_worker;` and the same for
   `onhold_crawler` and `onhold_export`.
3. **Cloudflare** (paid Workers plan, R2 turned on):
   `wrangler queues create onhold-reports`, `wrangler queues create onhold-reports-dead`,
   `wrangler queues update onhold-reports-dead --message-retention-period-secs 1209600` (14 days),
   `wrangler r2 bucket create` for `onhold-public`, `onhold-archive` and `onhold-exports` (keep the last two private), and
   `wrangler hyperdrive create onhold-db --caching-disabled` with the `workers` login and the database's direct address
   (`db.<project>.supabase.co`, port 5432). Put its id in `workers/consumer/wrangler.jsonc` and
   `workers/jobs/wrangler.jsonc`.
4. **Turnstile:** create a widget for `onhold.fyi`. It covers `www` as well.
5. **Secrets**, with `wrangler secret put -c workers/<name>/wrangler.jsonc`: intake `TURNSTILE_SECRET_KEY` and
   `QUEUE_KEY`; consumer `QUEUE_KEY` (the same value). Make the key with `openssl rand -hex 32`.
6. **Deploy:** `wrangler deploy -c workers/<name>/wrangler.jsonc` for consumer, jobs and intake, in this order: the consumer has to
   know a kind of message before intake sends one. Migrations come before the Workers, and the site comes last.
7. **First snapshot:** `pnpm snapshot` with the hosted address and secret key, then
   `pnpm check-backend https://onhold.fyi/`.
8. **GitHub:** variables `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_KEY`, `PUBLIC_TURNSTILE_SITE_KEY`,
   `PUBLIC_INTAKE_URL` (`https://api.onhold.fyi`), `PUBLIC_LIVE_URL` (`https://live.onhold.fyi`) and
   `CLOUDFLARE_ACCOUNT_ID`; secrets `SUPABASE_SECRET_KEY` and `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare
   Workers", limited to this account and domain). For crawl history: variable `CRAWL_ENABLED=true` and secret
   `CRAWL_DATABASE_URL` (the crawler login). Run the deploy workflow: it publishes the site.
9. **Old address:** redirect `berlindaniel.github.io/onhold/` to the new one, and check that a company page lands on the
   same company.
10. **By hand:** send one report on mobile data and one from a computer;
    `select count(distinct network) from intake.senders` must give 2. Start the Backend watch workflow once.

Delete the test reports afterwards with their codes, which tests the delete page too.

Before the form asks for model training or sale: have the privacy notice, terms and wording reviewed, then set
`ASKS_DATA_USE` in `src/lib/backend.ts`. Before a large promotion: load test.

With the variables set, reports sent as GitHub issues are not read. To go back, delete the variables and deploy.

## Collection history and candidate facts

```sh
pnpm collect --db                  # also record observations and changes
pnpm collect --db --due            # only pages whose turn it is: contact pages daily, the rest weekly
pnpm load-facts                    # record new versions of the company files (--dry-run to preview)
pnpm propose-facts delta           # ask Claude for candidate facts (costs money; --dry-run sends nothing)
```

`propose-facts` needs `ant auth login` or `ANTHROPIC_API_KEY`. It writes `data/candidates/<slug>.md`. Open each page,
check the quote, and edit the company file in a pull request. Nothing is applied automatically.

## Data releases

```sh
pnpm export --dry-run              # row counts; writes and records nothing
pnpm export                        # exports/<release>/
pnpm export --upload               # also to the private R2 bucket, then removes the local copy
pnpm export --archive r2://onhold-archive   # needed once reports are older than 90 days; see the script for its keys
```

Run it on a private machine with `DATABASE_URL` set to the export login, never in this repository's Actions. After a
deletion request, `export.rows` shows which releases held the report: ask holders of those to replace them.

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
| Overall Score, 0 to 100 | curated facts and reports, or sample reports | `overallPoints()` in `src/lib/overall.ts` |
| Availability Score, 0 to 100 (`reach` in code) | curated facts only | `reach()` in `src/lib/scoring.ts` |
| Speed, Quality | reports, or sample reports | `measures()` in `src/lib/measures.ts` |
| NPS, -100 to 100 | reports only, never samples | `intake.window_stats()`, kept in the daily snapshots |
| What answers first | curated facts only | `frontDoor()` |
| Ratings and report figures | reports, or sample reports | `reportStats()` |
| Guide: agent routes | curated facts only | `personRoutes()` in `src/lib/guide.ts` |
| Guide: requests | curated facts only | `journeys()` in `src/lib/guide.ts` and the questions in `src/lib/plain.ts`, from `tasks[].specs` |
| Score box on the index | curated facts, or the reports behind the figure | `scoreData()` in `src/lib/score-box.ts` |
| Chat menu | curated facts only | `chatOptions()` in `src/lib/guide.ts` |
| AI agent prompts | curated facts only | `prompts()` in `src/lib/prompts.ts` |
| Public record | CFPB / DOT as published | `pipeline/public-record.ts` |

Change a rule in `scoring.ts` and its list (`REACH_RUBRIC`) together. The site and `data.json` give each check and part from 0 to 100, and Our Methods says in words what counts most. The weights below stay out of both (owner's request, 2026-12-26).

### Overall Score

| Part | Points | Full points | No points |
| --- | --- | --- | --- |
| Outcomes | 40 | Quality 5 and every problem fixed (half each) | Quality 1 and none fixed |
| Availability | 25 | Availability Score 100 | 0 |
| Speed | 25 | No wait for a person | A wait of 30 minutes or more |
| Human help | 5 | People gave all of the help | Menus, bots and AI gave all of it |
| Who answers first | 5 | A person, by phone and in chat | AI, or not confirmed |

- Points run in a straight line between the two ends. They are added up per day, and the score shown is the latest day's (`latest()` in `src/lib/trend.ts`). The report figures of a day cover the 30 days before it.
- It is absolute: a company's score never depends on how others do.
- It needs every report figure. Without one there is no score, and the weights don't shift. A first answer that isn't confirmed earns 0.
- Phone status and Route to human are left out, because the Availability Score already counts staffed hours and routes. The public record is left out, because only some industries have one.
- It carries the Sample tag for as long as the company's reports are samples.
- The index never shows a sample. It has cited facts only, highest Availability Score first, until one company has a real Overall Score. The next build then brings back every column, highest Overall Score first, and the companies without one follow by Availability Score.
- It is worked out at build time from the daily snapshots and is not stored. Changing a weight therefore redraws its past, so say so in the pull request when you do. `SCORING_VERSION` covers the stored figures only.

### NPS

The report form asks how likely someone is to recommend the company, from 0 to 10 (`recommend`). NPS is the share of 9s and 10s
less the share of 0s to 6s, over the 30 days before. It follows the rules of every other figure: 10 answers from 7 days, and a
capped day. Reports sent before the question existed have no answer and don't count. It is not part of the Overall Score, and
the AI that reads a told story never guesses it. Bain & Company asks for the mark and its owners to be named: the Help center does.

### Industry trends

Both parts of the section on `/ai-vs-human/` come from `src/lib/industry.ts`, and neither uses sample reports.

- **Who answers first today** counts the phone lines and chats of an industry by what answers them (`frontDoor()`), from curated facts.
- **Customer reports over time** averages the daily snapshots of the companies with real figures. An industry needs 3 of them (`MIN_COMPANIES`). It gains a day with every nightly snapshot, without any change by hand.
- The past before the first reports stays empty. Neither BLS, the Census Bureau nor ACSI publishes a series of AI against human customer service by industry (looked for on 2026-12-26), and ACSI forbids promotional use of its scores without written consent.

## Guides

A guide is derived, never written. `personRoutes()` lists a company's documented routes to a person in
the fixed order of `ROUTE_TIERS` (direct answer, callback, phone shortcut, chat transfer, staffed channel,
main line). Each request is one entry of `tasks`. `journeys()` sorts its `specs` rows into the steps Get your things, Know the rules, the request itself,
Wait for the answer and Get more help by the words in their labels, so a new label should say what it is (deadline, fee, time).
Rows that say where to do it (`Web`, `App`, `Phone`, `Chat`, `Mail`, `In person`, `Start point`) become the pictures and the button of a
step; menu names go in order with ` > ` between them.

A task's `paths` hold the request tap by tap, from the company's own instructions. They replace the start point of the same kind.
One action per step (`open`, `sign_in`, `tap`, `choose`, `enter`, `press`, `say`, `call`). `label` is the exact name on the screen, `what` is plain
words for something that differs per customer, `where` is filled only when the source says where to look. `complete` is true only when the
published steps reach the end. Otherwise the guide shows a gap and offers a person. Never add a step the source doesn't state, even an obvious one.
A path is `about` a case only when it is not for everyone, such as "Prepaid" or "iPhone". `on: email` takes a `mailto:` address, and its steps are what to write.
A complaint to a government office (all its sources are regulators) comes last and replaces nothing. A channel with `about` is for one product only and
is never offered as the way to a person. Companies rename buttons: `pnpm check-steps [slug]` reads the pages again and lists the names that are gone.

Every other row becomes a question: `src/lib/plain.ts` holds one question per kind of
label (`Deadline` is "How long do I have?"). Prefer a label that is already there. A new one reads "What about …?" until it gets a
question of its own. To improve a guide, improve
the facts: add a `humanRoute` and `shortcut` to a phone line (from a source), set `callback`, `frontDoor`
or `chat.humanHandoff`, or fill in a task's `path`, `specs` and `url`. Reports never reorder the routes. When real
reports keep naming a route the facts do not document, that is the cue to look for a source for it.
