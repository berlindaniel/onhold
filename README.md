# Onhold

How to reach a person at big companies.

Customer support ratings, wait times and who answers: a person, a menu or an AI. Onhold has two halves:
crowd-sourced **ratings** of single support contacts, and a **guide** for each company, fed by those reports,
on the most direct line to a person or the fastest way to get it done without one.

**Mission:** give consumers the facts to hold companies accountable for better, fairer, faster service.

**Site:** https://berlindaniel.github.io/onhold/

Onhold is a stats-first record of customer support. For each company it shows:

- **Facts**: phone lines, hours, chat assistants, routes to a human agent, and how to get refunds,
  changes and cancellations done. Each fact cites its source.
- **What answers first**: a person, a scripted menu, or an AI assistant, on the phone and in chat.
- **Public record**: official complaint data where a regulator publishes it (CFPB today).
- **Ratings and reviews**: consumer reports of single support contacts, rated 1 to 5 on six dimensions, with how much was automated and how it ended. Charted per company and listed newest first.
- **Guide**: the documented routes to a person, most direct first, and the requests that can be finished online, each with what reports say worked. Built from the cited facts by fixed rules (`src/lib/guide.ts`); no tip is written by hand.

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

Scripts are TypeScript run directly by Node. No build step.

## How it is put together

```
data/           the dataset: one JSON file per company per layer
pipeline/       collector, extractors, official-dataset adapter, validator, report ingester
  schema.ts     single source of truth for every data file
src/            the site (Astro, static output, almost no client JavaScript)
  lib/scoring.ts  every computed number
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
