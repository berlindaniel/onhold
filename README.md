# Onhold

Customer service index: the availability, speed and quality of customer service at large US companies,
with a guide for each one to reaching an agent and completing common requests.

**Site:** https://onhold.fyi/

Onhold is a stats-first record of customer support. For each company it shows:

- **Facts**: phone lines, hours, chat assistants, routes to a human agent, and how to get refunds,
  changes and cancellations done. Each fact cites its source.
- **What answers first**: a person, a scripted menu, or an AI assistant, on the phone and in chat.
- **Public record**: official complaint data where a regulator publishes it (CFPB today).
- **Overall Score** (0 to 100): fixed weights in `src/lib/overall.ts`. Outcomes 40, availability 25, speed 25, human help 5, who answers first 5.
- **Measures**: Availability Score (0 to 100, from cited facts), Speed (median wait for an agent) and Quality (mean rating), the last two from consumer reports.
- **Customer reports**: single support contacts, rated 1 to 5 on six dimensions, with how much was automated and how it ended. Charted per company and listed newest first.
- **Guide**: the documented routes to an agent, most direct first, by fixed rules (`src/lib/guide.ts`), and one entry per common request. Shown one small step at a time, with pictures and plain questions (`src/lib/plain.ts`).

Facts, public record and reports are stored and shown apart. Only the Overall Score combines facts with reports, and it always shows the points behind it. The public record is never scored.

> **Sample data.** No real consumer reports exist yet. The reports sections currently show synthetic
> sample reports, tagged `Sample` everywhere they appear. They are drawn from one random distribution
> shared by all companies and say nothing about any of them. See [docs/DATA-PROCESS.md](docs/DATA-PROCESS.md#sample-reports).

## Run it

Needs Node 24 or newer and pnpm.

```sh
pnpm install
pnpm dev          # http://localhost:4321/
pnpm build        # static site in dist/
pnpm previews     # after a build: the pictures beside shared links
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

## Backend

Reports go from an intake Worker through a queue into Postgres, and published figures come back as files. The collector
keeps history in the same database, and an export job builds the data releases. Needs Docker.

```sh
pnpm db:start && pnpm workers:dev   # then, in other terminals: pnpm workers:jobs, pnpm dev
pnpm test:backend
pnpm db:stop
```

Design: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Operation: [docs/DATA-PROCESS.md](docs/DATA-PROCESS.md#report-backend).

Scripts are TypeScript run directly by Node. No build step.

## How it is put together

```
data/           the dataset: one JSON file per company per layer
pipeline/       collector, extractors, validator, report review, data releases
  schema.ts     single source of truth for every data file
shared/         code used by both the site's form and the Workers
src/            the site (Astro, static output, almost no client JavaScript)
  lib/scoring.ts  every computed number
workers/        report intake, queue consumer, scoring and publishing
supabase/       database migrations and local settings
docs/           architecture, data process, research checklist
.github/        deploy, data refresh, crawl history, report intake
```

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the parts, how data moves and who can read it.
- [docs/DATA-PROCESS.md](docs/DATA-PROCESS.md): the repeatable process for collecting and refreshing facts, and adding a company.
- [docs/RESEARCH-BRIEF.md](docs/RESEARCH-BRIEF.md): the checklist a person or an agent follows to write a company file.
- [PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md): what the product is and how it looks.

## Hosting

Cloudflare, published by `.github/workflows/deploy.yml` on every push to `main`. The address is set in
`astro.config.mjs`, `wrangler.jsonc` and `workers/{intake,jobs}/wrangler.jsonc`.

## Corrections

Open a [correction issue](https://github.com/berlindaniel/onhold/issues/new?template=correction.yml) with a source.
Companies are welcome to correct their own pages.

Onhold is independent and is not affiliated with any company listed.
