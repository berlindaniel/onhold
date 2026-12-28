---
name: Onhold
description: A white customer service index in black and one yellow. Descriptors, tables and one bar chart. Every fact keyed to its source.
colors:
  paper-0: "#ffffff"
  paper-1: "#f8f7f3"
  paper-2: "#efede6"
  paper-3: "#dcd8cd"
  line: "#e6e3da"
  edge: "#8f8b80"
  ink: "#14130f"
  ink-2: "#4a4841"
  ink-3: "#69665d"
  person: "#ffd447"
  person-hover: "#f7c51f"
  person-ink: "#14130f"
  open: "#0b7a3b"
  closed: "#c0341d"
  rate-3: "#8f8b80"
  rate-2: "#b7b2a5"
typography:
  display-index:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "5.75rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  display:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.015em"
  h1:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  h2:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  h3:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.15
  lead:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 500
    lineHeight: 1.5
  body:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.5
    fontFeature: "tnum"
  small:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.5
  micro:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
  figure:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.5
    fontFeature: "tnum"
  figure-hero:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "6rem"
    fontWeight: 800
    lineHeight: 1
    fontFeature: "tnum"
  sample-label:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 800
    lineHeight: 1.5
    letterSpacing: "0.08em"
rounded:
  pill: "999px"
  chip: "999px"
  control: "999px"
  well: "20px"
  row: "24px"
  panel: "32px"
spacing:
  s-1: "4px"
  s-2: "10px"
  s-3: "16px"
  s-4: "24px"
  s-5: "32px"
  s-6: "44px"
  s-7: "72px"
  s-8: "128px"
components:
  button-call:
    backgroundColor: "{colors.person}"
    textColor: "{colors.person-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 26px"
    height: "52px"
  button-call-hover:
    backgroundColor: "{colors.person-hover}"
  button-quiet:
    backgroundColor: "{colors.paper-0}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 26px"
    height: "52px"
  button-quiet-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-0}"
  button-small:
    typography: "{typography.small}"
    rounded: "{rounded.control}"
    padding: "0 18px"
    height: "42px"
  glyph:
    backgroundColor: "{colors.paper-3}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "40px"
  glyph-small:
    rounded: "{rounded.pill}"
    size: "30px"
  glyph-person:
    backgroundColor: "{colors.person}"
    textColor: "{colors.person-ink}"
  glyph-menu:
    backgroundColor: "{colors.paper-0}"
    textColor: "{colors.ink}"
  glyph-ai:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-0}"
  rail:
    backgroundColor: "{colors.paper-3}"
    rounded: "{rounded.pill}"
    height: "10px"
  rail-measure:
    backgroundColor: "{colors.paper-3}"
    rounded: "{rounded.pill}"
    height: "26px"
  rail-measure-compact:
    backgroundColor: "{colors.paper-3}"
    rounded: "{rounded.pill}"
    height: "14px"
  tag:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-2}"
    typography: "{typography.micro}"
    rounded: "{rounded.chip}"
    padding: "5px 14px"
  sample:
    textColor: "{colors.ink}"
    typography: "{typography.sample-label}"
    rounded: "{rounded.pill}"
    padding: "3px 10px"
  source-key:
    backgroundColor: "{colors.paper-3}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "0 5px"
    height: "20px"
  source-key-hover:
    backgroundColor: "{colors.person}"
    textColor: "{colors.person-ink}"
  panel:
    backgroundColor: "{colors.paper-0}"
    rounded: "{rounded.panel}"
    padding: "32px"
  field:
    backgroundColor: "{colors.paper-0}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "52px"
  nav-link:
    textColor: "{colors.ink-2}"
    typography: "{typography.small}"
    rounded: "{rounded.pill}"
    padding: "10px 18px"
  nav-link-current:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-0}"
  segment:
    textColor: "{colors.ink-2}"
    typography: "{typography.small}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  segment-pressed:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-0}"
  fold:
    backgroundColor: "{colors.paper-0}"
    rounded: "{rounded.row}"
    padding: "16px 32px"
  fold-hover:
    backgroundColor: "{colors.paper-1}"
  measure-cell:
    backgroundColor: "{colors.paper-0}"
    rounded: "{rounded.panel}"
    padding: "32px"
---

# Design System: Onhold

## Overview

**Creative North Star: "The Spec Sheet"**

Onhold reads like a well-set product data sheet: a label, a value, a source. A visitor learns the quality, speed and availability of one brand's customer service, then finds how to get what they need from it. White paper, black ink, one yellow for a person.

Few constructs, used everywhere: a measure, a bar chart, a label and value list, a table, a fold. Every page is built from those five, plus the trend graphs of a company, set in equal columns, with space between them.

The guides, How to use Onhold and the Help center are for someone who has never done this before (owner's request, 2026-12-24: "so easy that a 5 year old or a grandparent without technology experience could read them"). They have their own set of constructs, drawings first: numbered pictures, questions with answers, big choices.

**Key Characteristics:**
- Two kinds of screen (owner's rule, 2026-12-24). Visual ones (charts, graphs, the form) carry little text. Descriptive ones (guides, help, methods) explain. `docs/VOICE.md` says which is which.
- Two voices. Labels and values are descriptors. Everything that is a sentence sounds like a person said it (`docs/VOICE.md`).
- The Overall Score and three measures on every company, always in this order: Overall Score, Availability Score, Speed, Quality.
- Two chart forms: a horizontal bar with its label and value above it, and one trend graph per measure.
- Equal columns and mirrored panels. The same rows in the same order on every company page.
- Detail is folded. A closed company page shows the score graphs, contact, the agent routes and report charts.
- Light only. One typeface. Company logos stand free in their own colours.

## Copy

### Labels: table cells, chart labels, field names, tags, status words

These rules hold for labels only. Sentences, wherever they stand, follow `docs/VOICE.md` (owner's request, 2026-12-24).

- Descriptors and values, not sentences. "Median wait for agent", not "How long people usually wait".
- No commas. Join with "+" or "or", or use separate rows. Numerals keep their thousands separator. Official titles in cited data keep their wording.
- No slogans, catchphrases, jokes or address to the reader ("you", "your").
- Steps of Our Methods are named with a verb and its object: "Rank routes to human" (owner's request for prescriptive pages, 2026-12-23). Steps of the report form are the question they ask: "Which company did you contact?" (2026-12-24).
- A person is a Human. "Agent" is used only in "AI agent" and in quoted words such as First words: "agent" (2026-12-23).
- Say it once: a status that states the hours is not followed by the hours, and a figure explained under Method is not explained again on the page.
- Same thing, same word: Human, Menu, AI, Not confirmed, Not published, None.
- "Not confirmed" means no source either way. "Not found" and "None" mean looked for and absent. Never swap them.
- Dates are YYYY-MM-DD. Ranges use an en dash. Units follow the figure.
- Source page titles are quoted as published.
- Exceptions: the slogan on the index is the owner's, "Get help. Help others." (2026-12-24), with a line under it that says what a visitor does here and why a report matters. Each step of Our Methods opens with a short explainer in the owner's own words (2026-12-23), kept word for word.

### Plainest words: guides, How to use Onhold, Help center

- Short sentences and common words. Speak to the reader. Say "person", not "human", "representative" or "agent".
- A caption is a verb and little else: Call, Open, Look for, Say, Wait for a person. It is the same for every company. What differs stands beneath it: exact names on a tag, words to say in a speech bubble.
- A fact is a question a visitor would ask, with the documented answer: "How long do I have?", "Does it cost money?", "When will I hear back?". `src/lib/plain.ts` holds the questions, one per kind of fact, for all companies. Answers keep the words of the data file.
- One question at a time, answered with Yes or No. No jargon in the question.

## Colors

- **Signage Yellow** (`person`, #ffd447): a human, and the one thing to do next. Human discs, route discs, File a report, the action of a guide step, one part of every drawing, the wordmark tile. Never text or a thin line on white. Hover is `person-hover`.
- **Line Open Green** (`open`) and **Line Closed Red** (`closed`): live open and closed status, as text and dot.
- **Scale** (`scale-0` #c8321c, `scale-1` #e8711a, `scale-2` #eaa400, `scale-3` #6fa814, `scale-4` #15803d; 0 poor, 4 good): every bar that runs from poor to good, and the picked stars on the report form (the person's are yellow, the bot's are ink). Mixed without steps in `src/lib/scale.ts`. Marks only, never text.
- **Paper 0** page, every card, fields, quiet buttons. **Paper 1** tracks of range and tab controls, chips, hover. **Paper 2** stronger hover, chosen option, tags. **Paper 3** bar tracks and source keys.
- **Line** (#e6e3da): the rule between rows of a table or list. **Edge** (#8f8b80): field outlines and the dashed sample frame.
- **Ink** main text, bars of plain amounts, anything selected. **Ink 2** secondary text. **Ink 3** labels, column heads, sample figures. Ink 3 is not for text on Paper 3.
- **Rate 3** (#8f8b80): comparison bars. **Rate 2**: the outline of a "No" disc.

### Named Rules

**The One Job Rule.** Yellow is a person or the one thing to do next. At most one yellow button is in sight at a time: File a report at the top of a company page (owner's request, 2026-12-24), the action of the step in a guide, and on the report form Start talking, then Fill in my report, then Send my report. Everything automated is black and white.

**The Red to Green Rule.** A bar on a poor to good scale is coloured by how good its value is: red, amber, green (owner's request, 2026-12-23). Scores by share of the maximum, ratings from 1 to 5, waits from 0 to 30 minutes, results by outcome. Amounts with no good end (complaint counts, company responses, shares paid or acted on) stay ink. Trend lines take the same colours by height (owner's request, 2026-12-23).

**The Shape First Rule.** No meaning rests on colour alone. Discs differ by symbol and fill, open is a filled dot and closed a ring.

**The Grey Sample Rule.** Sourced figures are ink at 800. Synthetic figures are Ink 3 at 700 with a SAMPLE tag, and their columns cannot be sorted. They never appear on the index or in a link preview (owner's request, 2026-12-26).

## Typography

M PLUS Rounded 1c (self-hosted, 500, 700, 800) for words and figures, tabular numerals. Data figures use `.num`.

- **Index headline** (800, 7.6vw from 4rem to 5.75rem; 10.8vw on phones): two lines at every width, between the two bars.
- **Guides:** step heading H1 size (H2 on phones), captions and choices H3 size, answers Lead. Nothing a visitor must read is smaller than Lead. On phones captions, checklists and words to say are Lead, and tags and answers Body.
- **Display** (800, 3.5rem; 2rem on phones): the page heading everywhere else.
- **H2** (800, 2rem; 1.5rem on phones): section headings. **H3** (1.375rem; 1.25rem on phones): panel headings.
- **Lead** (1.125rem): fold titles, chart titles. Company names in the index are H3 size at 800.
- **Body** (1rem, 700): values in a label and value list.
- **Small** (0.9375rem): table cells, labels, bars. **Micro** (0.875rem): column heads and sub-lines.
- **Measure figure** (800; on a company page it stands at the end of its line, largest on the Overall Score; 2rem in the index; 1.25rem there on phones).

## Layout

- One centred wrap, 1320px, 44px sides (16px on phones).
- Spacing scale 4, 10, 16, 24, 32, 44, 72, 128px, stepping down at 760px and under. Sections sit 72px apart (44px on phones).
- **Rows stand level.** Cards in one row share their lines with `subgrid`: label and graph in Scores, question and answers in the AI debate, the rows of Phone and Chat in Contact. A label or value on two lines moves the whole row, never one card.
- **Sections share their columns.** A heading, its figures and the links under them start at the same edges. Every card has 32px of padding (24px in the AI debate, 14px and less on phones).
- **A word stands beside its meaning.** A drawing stands beside a term and its explanation, never above a gap.
- **No sections of definitions** (owner's request, 2026-12-26: overly prescriptive). What a score or label means is in the hover preview of its heading, the box behind a score, and Our Methods.
- **Index:** centred headline between the two bars of the pause mark, intro with File a report and I’m on hold now, each with a hover preview of what it gives the visitor (owner's request, 2026-12-25; the list needs no introduction), then industry tabs and a fixed table that opens with 10 rows at every width. The tabs and column headings dock at the top while the list scrolls, with a Top button whose pause mark fills with progress. Company, then seven columns, highest Overall Score first: Overall Score, Availability Score, Who answers, Speed, Quality, Phone status, Route to human. A company without a real score yet shows how many of the 10 reports it has, and follows by Availability Score. **Until the first real Overall Score exists** the table has cited facts only (Availability Score, Who answers, Phone status, Route to human), highest Availability Score first. Each build picks the layout (`anyRealScore()`), so nobody has to switch it (owner's request, 2026-12-26). Column labels start on one line, with second lines below. The four scores are equally wide, and Phone status is wide enough for "Hours unknown". Rows are at least 128px tall.
- **Index at 1180px and under:** the same table, one line per company, every value right under its own heading (owner's request, 2026-12-26: stacked metrics under stacked headings were hard to read). What doesn't fit is left out, since the company page has all of it: Who answers and Route to human first, Phone status at 920px, Availability Score at 640px. With cited facts only, Route to human leaves at 920px and Who answers at 640px, so a phone shows Availability Score and Phone status. Otherwise a phone shows the company, Overall Score, Speed and Quality, with a caret at the end of the row; a tap anywhere on it opens the company. Never put a second line of figures in a row. The columns that stay are set per table (`--cols`), the rest is shared (`.index` in `global.css`). The headings dock under the tabs and still sort. At 820px and under the search has a line of its own above them and tucks under the tabs. The list opens with 10 rows and "Show all companies" at every width (`SHORT` in `index.astro`). A search or an industry shows every match, Back returns to the open list, and without JavaScript every row shows. The headings stay put on a screen under 500px tall.
- **Your reports** (`/your-reports/`, owner's request, 2026-12-26): what a visitor filed from this browser in the last 90 days, in the table of the index: same rows, same layout on small screens (`.index` in `global.css`), newest first. On phones it keeps Overall, Wait and Outcome, with the date under the company. File a report only links to it, beside its time, for every visitor (owner's request, 2026-12-26). It never becomes a part of the form.
- **Company page, in order:** name with quick actions (File a report, number, Chat, Guides), Scores (the graph of the Overall Score on a tier of its own, then what goes into it), Who answers first (one path each for phone and chat), Contact (Phone and Chat, two equal panels whose five rows pair up: Number and Name with its link, Hours and Human hours, Answered by, Callback and Transfer to human, Source; then Hold clock under Phone), Guides (choices, then one step at a time), Customer reports (reports toward a real score, then three equal charts), Reference (folds).
- **Top bar:** three tabs, How to use Onhold, File a report, Help center (owner's request, 2026-12-24). The index has none selected; the wordmark leads there. Our Methods, Privacy, corrections and requests are in the footer and the Help center, and so is Why we built Onhold, which the index links to as well.
- **How to use Onhold** (owner's request, 2026-12-25: easier to digest, with motion that fits a how-to): three steps, each beside a screen that acts it out, with its button. The path runs from step 1 straight to step 3; the guide is optional (owner's request, 2026-12-26), so it stands beside the path on a dotted branch with an outlined number, the word Optional, and a way to skip to the report; then one report followed from the check to the next customer. Only the steps are numbered. **Help center:** four big choices, then questions in folds.
- **AI vs. Human, in order:** The AI debate, Industry trends, Guessing game, Who answers first (the map), Hold companies accountable.
- **Our Methods:** a rail of five steps, one on screen at a time: Collection, Scoring, Routing, Reports, Corrections. Each opens with the owner's explainer, then has one thing to try, and one example company runs through the first three (owner's request, 2026-12-26: click through it and understand fast). It says what counts and in which order, never the weights, points, limits or signs of a fake report. **Report form:** six steps in one outlined list, one open at a time, plus a 420px list of what follows (owner's request, 2026-12-23).
- **Phones keep things side by side** (owner's request, 2026-12-25): pages are dense and short, a label is said once, and graphs never stand one to a row. The graphs under the Overall Score, Phone and Chat stay two across in Who answers first and in Contact, and report charts and guide choices pair up. What the page has already said at the top (the File a report button, source keys in the paths) is not repeated lower down.
- At 820px tables marked `data--stack` become one block per row: its name, then its values two to a line, each under its label.
- A field is at least 16px on phones, or iOS zooms the page when it is tapped.
- Every grid column that holds data is `minmax(0, 1fr)`, so long values wrap and never widen the page. Checked down to 320px.
- Buttons and fields are 52px tall, small buttons 42px.

## Elevation & Depth

Flat. Surfaces are told apart by tone and space. No shadows, blur or gradients.

## Motion

Motion shows that two things are the same thing. Figures may move and grow but never count, so no wrong number is ever on screen. The hold clock is the one figure that runs, because it measures real time.

- **Row to page (the focal moment):** logo, name and figures travel from an index row to the head of the company page and its graphs, and back (560ms, 420ms on the way back). The old page clears first and the new one comes in when the parts are nearly home, so a figure never lies over other text. Cross-document view transition, names in `src/components/Travel.astro`. Browsers without it change pages as usual.
- **Opening:** the pause mark holds for 200ms, then its bars part and uncover the headline, and the first rows draw their bars. Only for a visitor who arrives from outside the site.
- **Sort and filter:** rows travel to their new place (520ms, `src/scripts/flip.ts`). After a filter they close up from at most 160px away, so the list is never empty. A second change picks them up mid-way.
- **Scroll:** a row further down draws its three bars in turn as it comes into view, then the agent disc lands.
- **Menus and guides:** unrolled from the top (300 to 420ms). Guide steps slide in from the right, or from the left on the way back.
- **How to use Onhold:** the steps arrive one at a time (owner's request, 2026-12-26), each when the end of the path reaches it: number, words, button, screen. Then its screen plays. A screen waits at its first moment, plays once when it comes into view (five seconds at most), and again from the button in its bar. A white pointer shows the hand, a yellow spot the press. The report travels as one yellow slip. The path between the steps fills as the page goes by. Without the script, and with reduced motion, every picture shows how its step ends.
- **Scores:** lines are drawn day by day once. A change of range zooms every graph around the last day (520ms).
- **Controls:** the black capsule slides between options (320ms, `src/scripts/seg.ts`), a fold unrolls (340ms open, 180ms closed), colours change in 160ms, a press is 0.97.
- `--ease-out` for everything that arrives, `--ease-part` for the opening only. No loops.
- Under `prefers-reduced-motion` nothing travels, draws or unrolls. Pages cross-fade in 160ms.

## Shapes

- Pill (999px) for buttons, tabs, fields, tags, keys and bars. Well (20px) for text areas. Row (24px; 18px on phones) for folds. Panel (32px; 22px on phones) for panels.
- **Solid:** a source confirms it. **Hatched bar:** a check no source could settle. **Hatched star, chip or slider:** our guess, waiting for a tap. **Dashed disc:** not confirmed. **Dashed frame** (1.5px Edge): synthetic data.
- Icons are one authored set on a 24px grid. Focus is a 2px ink outline.

## Components

### Measure (`Measure.astro`)
A figure and its unit over a bar, in the index and Your reports (14px bar). A company page shows the same figures on its graphs. Values come from `measures()` in `src/lib/measures.ts`, which also holds each measure's definition, scale, better direction and origin. Speed's bar is full at 60 minutes.

### Bars (`Bars.astro`)
The chart for anything at one point in time. Rows of label, value and bar on one scale per chart. `quiet` is a comparison row, `open` is hatched. No axes, legends or hover labels: the value is always printed.

### Overall Score (`src/lib/overall.ts`)
One absolute number from 0 to 100 (owner's request, 2026-12-25). It leads the measures and is drawn like them. Its box, its fold on the company page and Our Methods all list the same five parts in order of importance, each from 0 to 100. How much each part counts is said in words and never printed on the site (owner's request, 2026-12-26).

### One number per measure
Every score is its latest daily value, on the index and at the end of its graph (owner's request, 2026-12-26: a single source of the data). A daily value already covers the 30 days before it. `measures()`, the score box and the graphs share `latest()`.

### Monthly change (`Change.astro`)
Under every measure and every trend figure: a disc with an arrow, the difference in the unit of the measure, Past month. The arrow follows the number, the colour says better (green) or worse (red), and Speed adds slower or faster. A record shorter than a month prints the date of its first change.

### Menus (`MenuRow.astro`, `Select.astro`, `listbox.ts`)
Every dropdown is one construct (owner's request, 2026-12-23): company search, phone, chat, guides, and every select. A white panel with a 2px ink outline and Row radius, 8px inside, unrolled from under its field. Rows are at least 56px: logo or nothing, name over detail, one status or a check on the chosen row. One row is lit at a time, on Paper 2.
- **Never** use a bare `<select>` or `<datalist>`. `Select.astro` keeps the browser's select in the page for its value and for visitors without JavaScript.
- `listbox.ts` runs the keys for the search and the selects: arrows, Enter, Escape. A select also takes Space, Home, End and typed letters.
- `Select.astro` with `search` is a field to type in, for the company on the report form (owner's request, 2026-12-23). The list narrows with every letter, by short and full name. Only a choice from the list sets the value.
- The search in the top bar, on every page but the index, lists logo, name and industry, and narrows while typing.
- The index has its search field in the Company heading, which filters the table with every letter (owner's request, 2026-12-23). As cards, that heading stays above the list.

### Quick menus (`Quick.astro`)
Number, Chat and Guides at the top of a company page each open a menu (owner's request, 2026-12-23). One is open at a time. Escape, a choice or a click outside closes it. The number itself still calls in one tap; its menu has a joined button. At 1180px and under the buttons share a row and every menu is as wide as that row. On phones they stand two by two: File a report and the number, then Chat and Guides. When the number does not fit beside it, each takes a row.
File a report is first, yellow, and the one button without a menu (owner's request, 2026-12-24). It opens the report form with the company selected.
Rows are name, detail and one status: line status, first response or method. Chat has two halves: the company's documented chat and message options, and a prompt for an AI agent. The prompt is built from cited facts, shown in full and editable, then opened in ChatGPT, Claude, Grok or Perplexity. Gemini takes no prompt from a link, so the prompt is copied and the button says Paste.

### Guides (`Guides.astro`)
For someone who has never done this before (owner's request, 2026-12-24). Every guide of every company has the same parts in the same places:
1. **Choice** (`Picks.astro`): "What do you need help with?" and one big row per guide, with its drawing (on phones a tile, two to a row, drawing over name). The address holds the open guide, so the browser's Back button returns here.
2. **Step:** a heading, then numbered pictures with one thing to do in each (`Frames.astro`), one yellow button that does it, and the documented facts as questions with answers (`Facts.astro`). When there is more than one way to do it, "Choose one way" shows them one at a time, the best first.
   - **A tap** (`Tap.astro`) is a screen with the real name of the button on it, in yellow, and the same words beside it. Up to three pictures stand in a row, four when there are more, one under the other on a phone. Outside the guides, three short pictures stay side by side on a phone (`row`). With more than three, the yellow button stands in the first picture.
   - **A gap** is a dashed question mark: "We don’t have the next step yet". Nothing comes after it but the way to a person. Never "Follow the steps".
3. **Way on:** Next, or a question: "Did you reach a person?", "Did it work?". No leads to the next step. Yes ends the guide and asks for a report. So does the last No.
Requests run Get your things, Know the rules, the request itself, Wait for the answer, Get more help. A step without documented facts is left out, except the first, the request and the last. Talk to a person has one step per route, most direct first.
Read it to me reads the step on screen, and every step after it, until it is switched off. Without JavaScript all steps are listed.
Names on tags and answers come from cited facts. Tips on what to say and keep are the same for every company, and each guide says so beside its sources.

### Drawings (`Scene.astro`)
One set, 120 by 96, one ink line, white fill. Exactly one part is yellow: the thing to touch, or the person or thing that helps. The same drawing always means the same thing. A drawing never stands without its words.

### Screens that act (`Screen.astro`, `src/scripts/shows.ts`)
A drawn window with the Onhold mark and a replay button, used only on How to use Onhold. Inside is the real interface with a real company's facts, picked at build time (Amazon while it has what the pictures need). It is a picture: hidden from screen readers and out of the tab order, and the step beside it says the same. Each is drawn in its final state, and `shows.ts` holds the moves that lead there.

### Score box (`ScoreBox.astro`)
Every score on the index opens a box behind it (owner's request, 2026-12-24). It shows the figure and what went into it: the factors, each from 0 to 100, and the date they were last checked, or the bars behind Speed and Quality with the number of reports, the range, and the best and weakest part. No title, no explanation, no source count (the owner's edits, 2026-12-24). One script fills the box for every cell, so a change holds for all companies.

### Steps (`Rail.astro`, `Order.astro`, `ReportStage.astro`)
One disc for every step (`.stepdisc`): ringed ahead, filled when current, ticked when passed. The way forward is the ink button (`.btn--go`).
- **Rail:** equal columns joined by a line that fills. Used by Our Methods. Names hide on phones, where the step heading carries them.
- **Order:** a numbered list of name and one descriptor, for things that happen in a fixed sequence. `stack` for a narrow column.
- **Report form:** five steps. A question appears when the one before it is answered. A finished step closes to its answers on one line with Change. Next names what is missing. A step opens the next one by itself after its last answer is tapped, once, and never for someone on a keyboard. The wait has seven chips (No wait to 2 hours) above its two fields. The last step says how many questions are left. A card beside the form fills in as they answer and becomes the receipt; on phones it shows only there. The way to the company's page stands at the top of the receipt (owner's request, 2026-12-26).

### Hold clock (`HoldClock.astro`, `src/lib/clock.ts`)
A bar docked at the bottom of every page while someone is on hold. It starts from "I’m on hold now", or offers itself after a tap on a company's number. It shows the time, the company and what the time is worth at average US hourly earnings (Help center, `#clock`). "A person answered" and "I gave up" stop it and open the report form with the company, day, hour, channel, result and wait filled in. Closing it leaves an Undo for 8 seconds. The two bars of its pause mark fill once a minute. While it runs its button is the only yellow one.

### AI debate (`Debate.astro`, `src/lib/debate.ts`, `src/lib/poll.ts`)
One card per question people disagree on: two answers, then the share, its trend and where it started. The visitor answers first, so the figure doesn't answer for them. An answer is final.
The share starts at a published survey on the day Onhold went live (2026-12-24), and every answer on Onhold moves it (owner's request, 2026-12-25). The survey counts as 100 answers. Answers and the survey lose weight evenly and drop out after nine months, unless fewer than 100 would be left (owner's request, 2026-12-25). A question without a survey shows a share from 10 answers on. The graph is the one the company trends use, 0 to 100 with an ink line, since no answer is the good one. The survey and the number of Onhold answers always stand under it, and the Help center explains how the two are put together. Every survey figure is read at its source before it is added.

### Guessing game (`Guess.astro`, `src/lib/rounds.ts`)
Five rounds about facts already on the site: who answers the phone, which of two companies makes it easier to reach a person, which paid customers back more often. Only confirmed facts are asked about, the two sides are always clearly apart, and every answer links to its source. Sample figures are never used.

### Reports toward a real score (`Goal.astro`)
Ten slots, filled by real reports only, with File a report and I’m on hold now beside them. It goes away once the company has a real score.

### Findings (`Proof.astro`, `src/lib/findings.ts`)
Two large figures over a short line and a link to their source. One is computed from cited facts at build time. The other is the time it takes to file a report (owner's request, 2026-12-26): the word "estimated" stands in front of it until 10 reports have been timed, and the Help center says how the estimate is made.

### Shared picture (`src/scripts/share-picture.ts`)
A square drawn in the browser after a report is sent: the wait between the two bars of the pause mark, the bot's share, onhold.fyi. It states what the visitor reported and nothing else, and leaves the device only when they share or save it. The shared text ends with the link to the company's page.

### Link preview (`src/pages/preview/[slug].astro`, `pipeline/previews.ts`)
The picture beside a shared link, 1200 by 630. A company's has its mark, "How to reach a person at" with its name, and what answers first by phone and in chat, or its number where no source says. Every other page shows the slogan between the two bars. Cited facts only.

### Told report (`StoryBox.astro`, `Heard.astro`)
A box above the form takes the story, spoken or typed (owner's request, 2026-12-24). After it is read, all five steps stand open and a bar at the bottom counts what is left, jumps to the next one, and turns into Send my report at zero.
- What they said is filled in, with their words underneath and the few words around them.
- What we worked out is hatched and not chosen. One tap keeps it, a tap elsewhere changes it. There is no button that accepts everything.
- The wait always takes a tap, since speech mishears "fifteen" as "fifty". The comment goes out only after Post this.

### Stars (`Stars.astro`)
The person and the bot stand side by side with the same five words, so the two compare directly: yellow stars for the person, ink for the bot. The other four run red to green. The word for the picked star stands beside it. Overall is last and largest.
- **Our Methods:** every part keeps its address (`/method/#availability`), which opens its step. Steps out of sight are still found by the browser's search in the page. A menu picks the example company, and it goes along from step to step.

### Industry trends (`IndustryTrends.astro`)
On `/ai-vs-human/`. Two parts, and nothing made up in either (owner's request, 2026-12-26: accurate history that grows with reports).
**Who answers first today:** one row per industry with a bar split into AI, Menu, Person and Not confirmed, from cited facts. Its figures stand in columns at every width.
**Customer reports over time:** the share handled by AI and menus against people, with average quality laid over it on the same days. An industry joins once 3 of its companies have real figures, and gains a point with every daily snapshot. Until the first one does, one sentence and File a report stand in its place. Ink rises from the bottom, yellow fills the rest, and quality is a white line with an ink edge. Both scales start at 0 and end at their most, 100% and 5. One control picks the industry, the other the range, which opens on the shortest one that holds the record. Every company counts the same. No official series of AI against human customer service by industry exists, so the past stays empty (looked for on 2026-12-26).

### Answer map (`AnswerMap.astro`)
Who answers first at every company (owner's request, 2026-12-24). One territory per industry, one tile per company (six to a row on phones), coloured by the answer: Person yellow, Menu grey, AI ink, Not confirmed dashed, None found hatched. A small mark on each tile says the same without colour. Chat and Phone turn the tiles over. The key picks out one answer and dims the rest. A tile opens a card with both answers, the shortcut, the number and links to the guide, the sources and the report form. One Tab stop per territory, arrow keys inside it. Without scripts the map shows chat and each tile leads to the company's page.

### Paths (`WhoAnswers.astro`)
What happens after you call or open the chat, left to right: you, who answers, the handover, a person. A solid line is confirmed, a dotted one is not. A "?" stop links to the report form. At 700px and under the two paths run down the page side by side.

### Score graphs (`Trend.astro`)
The only place a company page shows its scores (owner's request, 2026-12-26: a single source of the data, no overview figures). The Overall Score leads on a tier of its own. Under it stands what goes into it, in order of importance: Outcomes (Quality, Problems fixed), Availability and speed, Human help (Human vs automated, Who answers first).
All graphs are drawn the same way: a line, three grid lines with their values, and the latest value at the end of the line. Height is how good the value is, so up is better on every graph and Speed has 0 min at the top. The line takes the red to green scale by height, by the same rule as the bars.
One range control sets every graph: 1d, 1w, 1mo, 6m, 1yr. It opens on 1mo, or on 1w while the record of the Overall Score is 8 days or shorter. Values are daily. Pointer, touch and arrow keys choose a day on all graphs at once, and each prints its value on that day. A dotted line joins the days on either side of a gap (owner's request, 2026-12-23). A record that starts inside the range prints its first date.
NPS has a row of its own under them, because it isn't part of the Overall Score (owner's request for NPS, 2026-12-26). It has no sample: until there are enough answers the row says so, and then it holds a graph like the others.
Three equal columns, rows of two at 1080px and under, phones included. A solid outline and ink for recorded values, a dashed outline and grey for sample values. The colour key and the links to Daily values and Our Methods close the section.

### Why we built Onhold (`why.astro`)
A post, not a page of parts (owner's request, 2026-12-26: no visuals, centered, quoted sections that appear while reading). One centered column of 40rem at 20px, with lines of the story set large and wider than the text. Ink runs down each passage as it comes up the screen, and the case manager's answer comes back four times. Without support for scroll timelines, or with reduced motion, everything is there from the start. Every fact is the founders' own.

### Spec list (`.spec`)
A `dl` of label (2 parts) and value (3 parts), one Line rule between rows. A Source row holds the keys and comes last.

### Table (`.data`)
Fixed equal columns, micro heads in Ink 3, one Line rule between rows. Sortable heads carry an arrow. The report log stays compact on phones: two lines of three values.

### Fold (`Fold.astro`)
Rows of one outlined list, parted by hairlines. Each is a native `details`: title, one meta value (method, count or score), chevron. At least 72px tall when closed (52px on phones). A link to anything inside a closed fold opens it (`src/scripts/reveal.ts`).

### Role discs (`Glyph.astro`)
Human (yellow), Menu (white with a black ring), AI (black), Not confirmed (dashed). Yes, Partial and No for facts. Always beside a text label.

### Route to human
Six tiers in a fixed order: Direct answer, Callback, Phone shortcut, Chat transfer, Message or visit, Main line. The index shows the first tier a company documents. The Talk to a person guide steps through all of them, one route per step, with hours and one action. A documented shortcut is the second picture of its step ("Press 0").

### Company logos (`Logo.astro`)
Files in `src/assets/logos/`, named by company slug, with origins in `SOURCES.md` there. No tile, tint or border. Centred in a 64 by 42px box in the index; 76px tall on a company page (40px on phones). In the index on phones the box is 44 by 26px.

### Line status (`LineStatus.astro`)
Open, Closed or Hours unknown, with the next change under it. Worked out in the browser from published hours.

### Source keys
Numbered 20px capsules, ascending. Each opens the Sources fold at its entry.

### Buttons and inputs
The one thing to do next is yellow (`.btn--call`), the way on in a set of steps is ink (`.btn--go`), everything else is a white capsule with an ink outline. In guides the main button is 68px tall (`.btn--big`). An untouched slider is hatched with no thumb. Form errors list the missing fields in ink, not red.

## Do's and Don'ts

### Do:
- **Do** start from the five constructs. Add a new one only when none of them can hold the data.
- **Do** give every company page the same rows in the same order, with "None" or "Not confirmed" where data is missing.
- **Do** print the value beside every bar.
- **Do** fold detail that most visitors will not need.
- **Do** tag every synthetic figure SAMPLE.
- **Do** set every card on white inside a 1.5px outline: solid Edge, or dashed Edge for sample data (owner's request, 2026-12-23).

### Don't:
- **Don't** write sentences where data stands. Plain sentences belong to the guides, How to use Onhold and the Help center. Prose from the research (chat notes, AI statements) stays in the data file, linked from Sources.
- **Don't** put information in hover labels. Two exceptions: the short preview on the first index column headings (owner's request, 2026-12-23), which also opens on keyboard focus, and the score box, which also opens on focus, click and tap.
- **Don't** add a third chart form, a second typeface or another accent colour.
- **Don't** give a card a grey ground, nest cards, or use side stripes, gradients, blur or shadows.
- **Don't** recolour or box a company's logo.
- **Don't** use the dashed frame for anything that is not synthetic data.
- **Don't** add a dark theme.
