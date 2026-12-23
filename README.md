# Onhold

Customer service index: the availability, speed and quality of customer service at large US companies,
with a guide for each one to reaching an agent and completing common requests.

**Site:** https://berlindaniel.github.io/onhold/

Onhold is a stats-first record of customer support. For each company it shows:

- **Facts**: phone lines, hours, chat assistants, routes to a human agent, and how to get refunds,
  changes and cancellations done. Each fact cites its source.
- **What answers first**: a person, a scripted menu, or an AI assistant, on the phone and in chat.
- **Public record**: official complaint data where a regulator publishes it (CFPB today).
- **Measures**: Availability Score (0 to 100, from cited facts), Speed (median wait for an agent) and Quality (mean rating), the last two from consumer reports.
- **Customer reports**: single support contacts, rated 1 to 5 on six dimensions, with how much was automated and how it ended. Charted per company and listed newest first.
- **Guide**: the documented routes to an agent, most direct first, by fixed rules (`src/lib/guide.ts`), and one entry per common request with its method, deadlines and fees.

Facts, public record and reports are kept apart and never blended into one number.

> **Sample data.** No real consumer reports exist yet. The reports sections currently show synthetic
> sample reports, tagged `Sample` everywhere they appear. They are drawn from one random distribution
> shared by all companies and say nothing about any of them. See [docs/DATA-PROCESS.md](docs/DATA-PROCESS.md#sample-reports).

## Run it

Needs Node 24 or newer and pnpm.

```sh
pnpm install
pnpm dev          # http://localhost:4321/onhold/
pnpm build        # static site in dist/
pnpm check        # type-check the pipeline and site code
```

## Data commands

```sh
pnpm validate                    # check every data file against the schema
pnpm collect                     # re-read every company's contact pages (add --dry-run to write nothing)
pnpm collect delta chase         # only these companies
pnpm read-page <url> [pattern]   # print one page's text the way the collector reads it
pnpm public-record               # pull CFPB complaint aggregates (add --dry-run to write nothing)
pnpm sample-reports              # regenerate synthetic sample reports
pnpm refresh                     # collect + public-record + validate
```

## Report backend (local only for now)

Needs Docker. Details in [docs/DATA-PROCESS.md](docs/DATA-PROCESS.md#report-backend).

```sh
pnpm db:start                    # local Supabase: database, API, report function, test mailbox. Writes the local settings files
pnpm snapshot                    # add companies and record today's figures (add --dry-run to send nothing)
pnpm dev                         # the report form now submits to the local database
open http://127.0.0.1:54324      # test mailbox: the confirmation links land here, no real email is sent
pnpm review-reports              # list confirmed reports; then: publish <id> or reject <id>
pnpm pull-reports                # copy published reports and snapshots into data/
pnpm test:backend                # test the running local database
pnpm db:stop                     # stop it; data is kept
```

Scripts are TypeScript run directly by Node. No build step.

## How it is put together

```
data/           the dataset: one JSON file per company per layer
pipeline/       collector, extractors, official-dataset adapter, validator, report ingester
  schema.ts     single source of truth for every data file
src/            the site (Astro, static output, almost no client JavaScript)
  lib/scoring.ts  every computed number
supabase/       database schema and local settings
docs/           the data process and the research checklist
.github/        deploy, weekly data refresh, report intake
```

- [docs/DATA-PROCESS.md](docs/DATA-PROCESS.md): the repeatable process for collecting and refreshing facts, and adding a company.
- [docs/RESEARCH-BRIEF.md](docs/RESEARCH-BRIEF.md): the checklist a person or an agent follows to write a company file.
- [PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md): what the product is and how it looks.

## Hosting

GitHub Pages, deployed by `.github/workflows/deploy.yml` on every push to `main`.
The site lives under `/onhold/`. For a custom domain, set `SITE_URL` and `BASE_PATH` (see `astro.config.mjs`).

## Corrections

Open a [correction issue](https://github.com/berlindaniel/onhold/issues/new?template=correction.yml) with a source.
Companies are welcome to correct their own pages.

Onhold is independent and is not affiliated with any company listed.
