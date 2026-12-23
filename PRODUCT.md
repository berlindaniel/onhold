# Product

<!-- impeccable:product-schema 1 -->

> Facts marked **(inferred)** were derived from the founding brief without an interview round. Correct them freely.

## Platform

web

## Stack

delegated: Astro (static output) + TypeScript + hand-written CSS, deployed to GitHub Pages by a GitHub Actions workflow. Chosen because every page is generated from versioned data files, the site needs almost no client JavaScript, and the brief fixes GitHub as the host for now. Data pipeline is plain Node scripts in the same repo.

## Users

- **Primary:** consumers about to contact a company's support (refund, change, cancellation, billing dispute) who want to know the fastest working route to a resolution before they start. **(inferred)** Typical scene: phone in hand or laptop open, mildly stressed, often already on hold.
- **Secondary:** consumers choosing between brands (airline, carrier, bank) who want to weigh how each one treats customers when something goes wrong. **(inferred)**
- **Tertiary:** journalists, researchers and the companies themselves checking the record. **(inferred)**

## Product Purpose

**Slogan (the owner's words):** "How to reach a person at big companies."

Onhold has two elements, in the owner's words: "1) crowd-sourced ratings/reviews/reports 2) leveraging the data from 1) to feedback into guides for the biggest companies on how to bypass their AI systems to get the most direct line to humans, or how to best leverage their website/ai tools to get what you need the quickest without ever talking to a human."

Onhold is a stats-oriented aggregator of how companies' customer support actually works. For each company it shows:

1. Objective, sourced facts about support channels: phone lines, hours, chatbots and their vendors, routes to a human.
2. How much of the support flow is automated versus human.
3. Public-record outcome data where an official dataset exists.
4. Consumer ratings and reviews of support contacts, including how often refunds, changes and other complex requests succeed.
5. A guide in two lanes: the most direct documented routes to a person, and what can be done on the website or with the assistant without one. Reports feed it: each lane shows what reporters say worked.

**Mission (the owner's words):** to empower consumers to hold businesses accountable for providing the highest quality, fairest, quickest customer service. On the site this reads: "give consumers the facts to hold companies accountable for better, fairer, faster service."

Success means a visitor can decide how to contact a company, or whether to pick that brand, within a minute, and trusts the numbers because each one shows where it came from.

## Positioning

Review sites rate the whole company. Onhold rates only the support flow, separates sourced facts from opinion, and publishes the evidence, the method and the collection pipeline in the open. **(inferred)**

## Operating Context

- Visitors arrive from search or a shared link, mostly on phones, looking for one company. **(inferred)**
- Facts are gathered by a repeatable pipeline (`pipeline/`): a registry of companies and seed URLs, an HTTP collector with robots.txt compliance, extractors for phone numbers, hours and chat vendors, official-dataset adapters, and a curated layer for facts a crawler cannot read. Every fact carries a source URL and a checked date.
- Consumer ratings are collected through structured GitHub issue forms for now (no backend), then ingested into data files by a workflow.

## Capabilities and Constraints

- Static site only. No server, database or accounts in this phase.
- Public GitHub repo; GitHub Pages hosting.
- Scores must be reproducible from the data in the repo. Every score links to its inputs.
- Launch decision (owner): the reports layer is seeded with synthetic sample reports so the interface is populated. Every sample report and every figure derived from one is labeled SAMPLE, is generated from one shared random distribution so it says nothing about any company, and never feeds the objective scores. Sample data lives apart from real reports and is removed once real ones arrive.
- Terminology: **Reach** (how reachable a human is), **Front door** (what answers first on each channel: person, menu or AI), **Public record** (official complaint data), **Reports** (consumer ratings of one support contact).
- Undecided: long-term backend for ratings, moderation policy at scale, company right-of-reply workflow beyond GitHub issues, coverage beyond the US.

## Brand Commitments

- Name: Onhold (confirmed by the owner).
- Binding reference from the brief: "The UI should be inspired by Flighty."
- Voice: plain, exact, neutral toward companies. States what was observed and when. **(inferred)**

## Evidence on Hand

- Seed dataset in `data/`: company facts collected by the pipeline and by cited research, with source URLs.
- Official datasets: CFPB Consumer Complaint Database (financial companies), US DOT Air Travel Consumer Report (airlines).
- No real consumer reports yet; the reports layer holds labeled synthetic samples only. No testimonials, press or traffic figures. Do not fabricate any of these.

## Product Principles

1. Facts and opinion never share a number. Sourced facts, public record and consumer reports are shown as separate layers.
2. Every figure shows its source, sample size and date.
3. Fair to companies: describe automation, do not condemn it; publish corrections and replies.
4. Answer the immediate question first: how do I reach someone who can fix this, right now?
5. The method and the data are public and repeatable.
6. A guide never invents a tip. Its routes and shortcuts come from cited sources by one fixed rule for every company; what reports say sits beside them, counted and labeled.

## Accessibility & Inclusion

WCAG 2.2 AA as the target: keyboard operable, visible focus, 4.5:1 body contrast, reduced-motion support, no information carried by color alone. **(inferred)**
