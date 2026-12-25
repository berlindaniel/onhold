---
version: 1
slug: "src-pages-index-astro"
primary_target: "src/pages/index.astro"
related_targets: ["src/pages/c/[slug].astro","src/pages/report.astro","src/pages/method.astro","src/pages/how.astro","src/pages/help.astro"]
---

# Surface brief: Onhold app (board, company page, report form, method)

- **Scope:** `/` (index of companies), `/c/<slug>/` (one company: measures, contact, guide, customer reports, reference), `/report/` (report form), `/method/` (method specification), `/how/` (how to use the site), `/help/` (questions and answers).
- **Mode:** Operate. Visitors arrive with one company in mind and a problem to fix, or to compare brands.
- **Audience and job:** a consumer about to contact support, or choosing between brands. Job: learn within a minute the quality, speed and availability of a brand's customer service, and how to get what they need from it.
- **Proof on hand:** curated facts with sources per company, crawler confirmations, CFPB complaint aggregates, labeled sample reports.
- **Constraints:** static site on Cloudflare at `onhold.fyi`; no client framework; every figure shows source or sample status.
- **Owner's pins, in force:** white backgrounds with black accents to suit the yellow pause mark; generous space; each company's freestanding logo beside its name on the index and its own page; rounded face and shapes; lists that sort by column. Added 2026-12-23: "eliminate all sentence-like text and hokey slogans. pure descriptors, avoid commas and catchphrases. talk like you're bound to industrial spec code language", and "prefer simple graphs, charts, space in the layout, lists/tables, and symmetrical/easy to view constructs". This retires the earlier slogan, charter, mission line, loop, hover labels, dot plot, week strips and route lines.
- **Owner's decisions, 2026-12-23:** Speed and Quality stay visible while synthetic, tagged SAMPLE and not sortable; "Reach" is named "Availability"; AI statements and chat and channel notes live in the data files, not on pages.

- **Owner's decisions, 2026-12-24:** the slogan "Get help. Help others."; the index opens without a selected tab, and the tabs are "How to use Onhold", "File a report" and "Help center"; hovering a score shows "a box showing how that data came to be (profile, contributing factors, sample size, etc.)"; File a report is yellow and first on a company page; guides "need to be so easy that a 5 year old or a grandparent without technology experience could read them and understand what to do", "using consistent visual constructs from guide to guide". For guides, how-to and help this replaces the descriptors-only voice of 2026-12-23.

## Direction contract

**THESIS:** Onhold is a spec sheet for customer service: the same measures, rows and order for every company, so reading one page teaches all of them. It refuses the review site's star averages and opinion cards, and it refuses explaining data in prose. The guides are the other half: picture instructions, one small step at a time, for someone who has never done this.

**OWN-WORLD:** White paper, black ink, one yellow for an agent. One rounded signage face for words and figures. Five constructs: measure, bars, label and value list, table, fold. Discs for agent, menu and AI, told apart by shape first. Hatched means not confirmed, dashed frame means synthetic. Red to green on every bar with a poor and a good end (owner's request, 2026-12-23) and on live line status.

**STORY:** The visitor finds their company in the index, compares Availability, Speed and Quality, sees whether the phone line is open and which agent route is the most direct, and opens the page. There they call or chat from two matching panels, or open the one request they came for. Every fact is keyed to a source.

**FIRST VIEWPORT:** Index: top bar, the owner's slogan and a line on what a visitor does here (2026-12-24), industry tabs, then the table. Headline and intro are centred, and the list responds to scrolling (owner's request, 2026-12-23). Company page: logo and name, three measures, the trend graphs (owner's requests, 2026-12-23: near the top, then "each measure" its "own smaller graph with a single toggle for the time frame", one line style, red to green), then Phone and Chat panels. File a report is the yellow button beside the name.

**FORM:** Data sheet. Signature move: the three equal measures, identical in the index row and at the top of the company page. The row travels into the page: the same figures and bars move and grow (owner's request, 2026-12-23: "animate and even bolder"). The index headline stands between the two bars of the pause mark.
