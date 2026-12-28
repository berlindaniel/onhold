# Product

<!-- impeccable:product-schema 1 -->

> Facts marked **(inferred)** were derived from the founding brief without an interview round. Correct them freely.

## Platform

web

## Stack

delegated: Astro (static output) + TypeScript + hand-written CSS, published to Cloudflare at onhold.fyi by a GitHub Actions workflow. Chosen because every page is generated from versioned data files, the site needs almost no client JavaScript, and static files cost nothing to serve (owner's choice of host and domain, 2026-12-24). Data pipeline is plain Node scripts in the same repo.

## Users

- **Primary:** consumers about to contact a company's support (refund, change, cancellation, billing dispute) who want to know the fastest working route to a resolution before they start. **(inferred)** Typical scene: phone in hand or laptop open, mildly stressed, often already on hold.
- **Secondary:** consumers choosing between brands (airline, carrier, bank) who want to weigh how each one treats customers when something goes wrong. **(inferred)**
- **Tertiary:** journalists, researchers and the companies themselves checking the record. **(inferred)**

## Product Purpose

**North star (the owner's words, 2026-12-23):** "helping a viewer understand the quality, speed, and availability of customer service from the covered brands, as well as the most intuitive guide on how they can get what they need from said brand."

Onhold has two elements, in the owner's words: "1) crowd-sourced ratings/reviews/reports 2) leveraging the data from 1) to feedback into guides for the biggest companies on how to bypass their AI systems to get the most direct line to humans, or how to best leverage their website/ai tools to get what you need the quickest without ever talking to a human."

Onhold is a stats-oriented aggregator of how companies' customer support actually works. For each company it shows:

1. Objective, sourced facts about support channels: phone lines, hours, chatbots and their vendors, routes to a human.
2. How much of the support flow is automated versus human.
3. Public-record outcome data where an official dataset exists.
4. Consumer ratings and reviews of support contacts, including how often refunds, changes and other complex requests succeed.
5. A guide: the documented routes to an agent, most direct first, then one entry per common request with its method, deadlines and fees.

It is built to make visitors want to take part (owner's request, 2026-12-25: "a more gamified, live-updating, compelling platform" with a "clear provocative edge"): questions on AI in customer service with a running count of the answers, a guessing game about cited facts, a clock for people who are on hold, and live reports. The edge comes from questions and sourced figures, never from a claim about a company.

It also sets the two kinds of help side by side on `/ai-vs-human/`, as the owner laid it out on 2026-12-24: industry trends (who answers first today from cited facts, then the share handled by AI against people with average quality on the same days, from real reports only), an interactive map of who answers first at each company, and how to keep holding companies accountable with resources on Onhold and beyond it.

Every company carries an **Overall Score** (owner's request, 2026-12-25) and the same three measures: **Availability Score** (cited facts), **Speed** and **Quality** (consumer reports). The Overall Score is an absolute number from 0 to 100 with fixed weights: outcomes count the most, then availability and speed equally, then everything else.

**Mission (the owner's words):** to empower consumers to hold businesses accountable for providing the highest quality, fairest, quickest customer service. The owner's landing slogan, set 2026-12-24: "Get help. Help others." The line under it makes clear that filing reports is a core part of Onhold: it keeps the information accurate and holds brands accountable. No other page carries slogans.

Success means a visitor can decide how to contact a company, or whether to pick that brand, within a minute, and trusts the numbers because each one shows where it came from.

## Positioning

Review sites rate the whole company. Onhold rates only the support flow, separates sourced facts from opinion, publishes the evidence, and explains its method without printing the formula (owner's request, 2026-12-26). **(inferred)**

## Operating Context

- Visitors arrive from search or a shared link, mostly on phones, looking for one company. **(inferred)**
- Facts are gathered by a repeatable pipeline (`pipeline/`): a registry of companies and seed URLs, an HTTP collector with robots.txt compliance, extractors for phone numbers, hours and chat vendors, official-dataset adapters, and a curated layer for facts a crawler cannot read. Every fact carries a source URL and a checked date.
- Consumer ratings are collected by the site's report form and stored in a database (Cloudflare and Supabase, in production since 2026-12-24). `docs/ARCHITECTURE.md` describes it.

## Capabilities and Constraints

- The published site is static. Reports go to a separate backend; visitors have no accounts. The hold clock, best game, past waits and the reports filed in the last 90 days (without their comments; owner's request, 2026-12-26) are kept in the visitor's browser and never sent; `/privacy/` has a button that clears them. Debate answers are counted per day, without a name. Requests for a company go to the database (owner's request, 2026-12-25).
- A visitor can tell the story out loud or type it, and AI fills in the report form from it (owner's request, 2026-12-24). The visitor checks every answer before sending. AI never writes in a visitor's name: the comment holds only their own sentences.
- Public GitHub repo; Cloudflare hosting.
- Scores must be reproducible from the data in the repo. Every score links to its inputs.
- Launch decision (owner): the reports layer is seeded with synthetic sample reports so the interface is populated. Every sample report and every figure derived from one is labeled SAMPLE, is generated from one shared random distribution so it says nothing about any company, and never feeds the objective scores. Sample data lives apart from real reports and is removed once real ones arrive. Since 2026-12-26 the home page and link previews show no samples at all.
- Terminology on the site: **Overall Score** (outcomes, availability, speed, human help and who answers first by fixed weights, 0 to 100; `src/lib/overall.ts`), **Availability Score** (documented human access and staffed hours, 0 to 100; called `reach` in code and data), **Answered by** (what answers first on each channel: human, menu or AI; `frontDoor` in code), **Human** (a person at the company; "agent" alone is not used, since visitors read it as AI), **Public record** (official complaint data), **Reports** (consumer ratings of one support contact).
- Undecided: moderation policy at scale, company right-of-reply workflow beyond GitHub issues, coverage beyond the US.

## Brand Commitments

- Name: Onhold (confirmed by the owner).
- Binding reference from the brief: "The UI should be inspired by Flighty."
- Voice (the owner's words, 2026-12-23): "pure descriptors, avoid commas and catchphrases. talk like you're bound to industrial spec code language." That holds for labels and data. Every sentence follows `docs/VOICE.md`, since the owner asked on 2026-12-24 that anything AI writes here be "wholly human" and "concise, clear, and human tone in text". Guides go further (the owner's words, 2026-12-24): "so easy that a 5 year old or a grandparent without technology experience could read them and understand what to do", with "consistent visual constructs from guide to guide". Neutral toward companies.
- Text (owner's rules, 2026-12-24): "Make normal, full sentences." No mention of how many companies are covered, since the catalog keeps growing. Visual screens carry little text, and descriptive pages do the explaining.
- Layout (the owner's words): "simple graphs, charts, space in the layout, lists/tables, and symmetrical/easy to view constructs."

## Evidence on Hand

- Seed dataset in `data/`: company facts collected by the pipeline and by cited research, with source URLs.
- Official datasets: CFPB Consumer Complaint Database (financial companies), US DOT Air Travel Consumer Report (airlines).
- Almost no real consumer reports yet (one on 2026-12-24); the reports layer shows labeled synthetic samples until a company has enough. No testimonials, press or traffic figures. Do not fabricate any of these.

## Product Principles

1. Facts and opinion never share a number. Sourced facts, public record and consumer reports are shown as separate layers.
2. Every figure shows its source, sample size and date.
3. On the customer's side and fair to companies: say plainly what a bad call feels like, but take no points off for using automation, and say nothing about one company that its sources or reports do not show. Publish corrections and replies.
4. Answer the immediate question first: how do I reach someone who can fix this, right now?
5. The data and its sources are public. The method is explained well enough to trust, without weights, limits or the signs of a fake report (owner's request, 2026-12-26).
6. A guide never invents a tip. Its routes and shortcuts come from cited sources by one fixed rule for every company; reports are shown apart from it, counted and labeled.

## Accessibility & Inclusion

WCAG 2.2 AA as the target: keyboard operable, visible focus, 4.5:1 body contrast, reduced-motion support, no information carried by color alone. **(inferred)**
