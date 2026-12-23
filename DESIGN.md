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
    fontSize: "4rem"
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
    backgroundColor: "{colors.paper-1}"
    rounded: "{rounded.panel}"
    padding: "44px"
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
    backgroundColor: "{colors.paper-1}"
    rounded: "{rounded.row}"
    padding: "16px 32px"
  fold-hover:
    backgroundColor: "{colors.paper-2}"
  measure-cell:
    backgroundColor: "{colors.paper-1}"
    rounded: "{rounded.panel}"
    padding: "32px"
---

# Design System: Onhold

## Overview

**Creative North Star: "The Spec Sheet"**

Onhold reads like a well-set product data sheet: a label, a value, a source. A visitor learns the quality, speed and availability of one brand's customer service, then finds how to get what they need from it. White paper, black ink, one yellow for a person.

Few constructs, used everywhere: a measure, a bar chart, a label and value list, a table, a fold. Every page is built from those five, plus one trend graph per company, set in equal columns, with space between them.

**Key Characteristics:**
- Descriptors only. No sentences, slogans or catchphrases on any page.
- Three measures on every company, always in this order: Availability, Speed, Quality.
- Two chart forms: a horizontal bar with its label and value above it, and one trend graph per company.
- Equal columns and mirrored panels. The same rows in the same order on every company page.
- Detail is folded. A closed company page shows measures, contact, the agent routes and report charts.
- Light only. One typeface. Company logos stand free in their own colours.

## Copy

- Descriptors and values, not sentences. "Median wait for agent", not "How long people usually wait".
- No commas. Join with "+" or "or", or use separate rows. Numerals keep their thousands separator. Official titles in cited data keep their wording.
- No slogans, catchphrases, jokes or address to the reader ("you", "your").
- Same thing, same word: Agent, Menu, AI, Not confirmed, Not published, None.
- "Not confirmed" means no source either way. "Not found" and "None" mean looked for and absent. Never swap them.
- Dates are YYYY-MM-DD. Ranges use an en dash. Units follow the figure.
- Source page titles are quoted as published.
- One exception: the headline and intro at the top of the index are the owner's own sentences, kept word for word.

## Colors

- **Signage Yellow** (`person`, #ffd447): an agent, and the Call action. Agent discs, route discs, the Call button, a documented shortcut, the wordmark tile. Never text or a thin line on white. Hover is `person-hover`.
- **Line Open Green** (`open`) and **Line Closed Red** (`closed`): live open and closed status, as text and dot.
- **Scale** (`scale-0` #c8321c, `scale-1` #e8711a, `scale-2` #eaa400, `scale-3` #6fa814, `scale-4` #15803d; 0 poor, 4 good): every bar that runs from poor to good, and the picked 1 to 5 cells on the report form. Mixed without steps in `src/lib/scale.ts`. Marks only, never text.
- **Paper 0** page, fields, quiet buttons. **Paper 1** panels, folds, phone cards. **Paper 2** hover and tags. **Paper 3** bar tracks and source keys.
- **Line** (#e6e3da): the rule between rows of a table or list. **Edge** (#8f8b80): field outlines and the dashed sample frame.
- **Ink** main text, bars of plain amounts, anything selected. **Ink 2** secondary text. **Ink 3** labels, column heads, sample figures. Ink 3 is not for text on Paper 3.
- **Rate 3** (#8f8b80): comparison bars. **Rate 2**: the outline of a "No" disc.

### Named Rules

**The One Job Rule.** Yellow is an agent or a way to one. Everything automated is black and white.

**The Red to Green Rule.** A bar on a poor to good scale is coloured by how good its value is: red, amber, green (owner's request, 2026-12-23). Scores by share of the maximum, ratings from 1 to 5, waits from 0 to 30 minutes, results by outcome. Amounts with no good end (complaint counts, closure types, relief rates) stay ink. Trend lines keep their stroke styles, because there colour and stroke name the measure.

**The Shape First Rule.** No meaning rests on colour alone. Discs differ by symbol and fill, open is a filled dot and closed a ring.

**The Grey Sample Rule.** Sourced figures are ink at 800. Synthetic figures are Ink 3 at 700 with a SAMPLE tag, and their columns cannot be sorted.

## Typography

M PLUS Rounded 1c (self-hosted, 500, 700, 800) for words and figures, tabular numerals. Data figures use `.num`.

- **Display** (800, 3.5rem; 2.25rem on phones): the page heading.
- **H2** (800, 2rem): section headings. **H3** (1.375rem): panel headings.
- **Lead** (1.125rem): fold titles, chart titles, company names in the index.
- **Body** (1rem, 700): values in a label and value list.
- **Small** (0.9375rem): table cells, labels, bars. **Micro** (0.875rem): column heads and sub-lines.
- **Measure figure** (800, 4rem on a company page; 1.375rem in the index).

## Layout

- One centred wrap, 1320px, 44px sides (20px on phones).
- Spacing scale 4, 10, 16, 24, 32, 44, 72, 128px, stepping down at 760px and under. Sections sit 72px apart (60px on phones).
- **Index:** centred headline, intro and industry tabs, then a fixed table. The tabs and column headings dock at the top while the list scrolls, with a Top button whose pause mark fills with progress. Company 24%, then five equal columns. Rows are at least 108px tall. At 1080px and under each row is a card: company, three equal measures, two equal facts. A select takes over sorting.
- **Company page, in order:** name with quick actions (number, Chat, Guide), measures (three equal cells), Trend, Contact (Phone and Chat, two equal panels with the same six rows), Guide (folds), Customer reports (three equal charts), Reference (folds).
- **Method page:** folds in four groups: Scores, Contact, Reports, Data. **Report form:** form plus a 420px process list.
- Three and two column groups stack at 820px. Tables marked `data--stack` turn into label and value lists at 820px.
- Every grid column that holds data is `minmax(0, 1fr)`, so long values wrap and never widen the page. Checked down to 320px.
- Buttons and fields are 52px tall, small buttons 42px.

## Elevation & Depth

Flat. Surfaces are told apart by tone and space. No shadows, blur or gradients. Motion is 160ms colour changes, the fold chevron and a 0.97 press. The index adds one authored moment: a row draws its three bars in turn as it scrolls into view, and the yellow agent disc lands last (about 0.8s). Figures never animate, so no wrong number is ever on screen. All movement stops under `prefers-reduced-motion`.

## Shapes

- Pill (999px) for buttons, tabs, fields, tags, keys and bars. Well (20px) for text areas. Row (24px) for folds and phone cards. Panel (32px) for panels.
- **Solid:** a source confirms it. **Hatched bar:** a check no source could settle. **Dashed disc:** not confirmed. **Dashed frame** (1.5px Edge): synthetic data.
- Icons are one authored set on a 24px grid. Focus is a 2px ink outline.

## Components

### Measure (`Measure.astro`)
A figure and its unit over a bar. Large on a company page, compact in the index. Values come from `measures()` in `src/lib/measures.ts`, which also holds each measure's definition, scale, better direction and origin. Speed's bar is full at 60 minutes and says so on the method page.

### Bars (`Bars.astro`)
The chart for anything at one point in time. Rows of label, value and bar on one scale per chart. `quiet` is a comparison row, `open` is hatched. No axes, legends or hover labels: the value is always printed.

### Trend graph (`Trend.astro`)
Several measures over time on one 0 to 100 index, 30 days by default, 90 on request. One axis, never two: Speed is turned over so 100 is no wait. Lines differ by stroke, not colour: Availability solid black, Agent share yellow with a black edge, Quality grey, Speed dashed, Resolved dotted. The keys under the graph are the legend, the readout for the chosen day and the switch for each line, so there is no floating label. Pointer, touch and arrow keys choose a day. Days without data are gaps, and a day alone between gaps is a point. Solid lines end in a disc, broken lines in a ring. The cited value is ink, sample values are grey. Notes and links to the Daily values table and the spec sit inside the frame.

### Spec list (`.spec`)
A `dl` of label (2 parts) and value (3 parts), one Line rule between rows. A Source row holds the keys and comes last.

### Table (`.data`)
Fixed equal columns, micro heads in Ink 3, one Line rule between rows. Sortable heads carry an arrow. The report log stays compact on phones: two lines of three values.

### Fold (`Fold.astro`)
A native `details` on Paper 1: title, one meta value (method, count or score), chevron. At least 84px tall when closed. A link to anything inside a closed fold opens it (`src/scripts/reveal.ts`).

### Role discs (`Glyph.astro`)
Agent (yellow), Menu (white with a black ring), AI (black), Not confirmed (dashed). Yes, Partial and No for facts. Always beside a text label.

### Agent route
Six tiers in a fixed order: Direct answer, Callback, Phone shortcut, Chat transfer, Staffed channel, Main line. The index shows the first tier a company documents. The guide lists all of them with first response, hours and one action. A documented shortcut is a yellow capsule ("Key 0").

### Company logos (`Logo.astro`)
Files in `src/assets/logos/`, named by company slug, with origins in `SOURCES.md` there. No tile, tint or border. Centred in a 64 by 42px box in the index; 76px tall on a company page (52px on phones).

### Line status (`LineStatus.astro`)
Open, Closed or Hours unknown, with the next change under it. Worked out in the browser from published hours.

### Source keys
Numbered 20px capsules, ascending. Each opens the Sources fold at its entry.

### Buttons and inputs
Call is yellow, everything else is a white capsule with an ink outline. An untouched slider is hatched with no thumb. Form errors list the missing fields in ink, not red.

## Do's and Don'ts

### Do:
- **Do** start from the five constructs. Add a new one only when none of them can hold the data.
- **Do** give every company page the same rows in the same order, with "None" or "Not confirmed" where data is missing.
- **Do** print the value beside every bar.
- **Do** fold detail that most visitors will not need.
- **Do** tag every synthetic figure SAMPLE.

### Don't:
- **Don't** write sentences on a page. Prose from the research (chat notes, AI statements) stays in the data file, linked from Sources.
- **Don't** put information in hover labels.
- **Don't** add a third chart form, a second typeface or another accent colour.
- **Don't** put a border on a panel, nest panels, or use side stripes, gradients, blur or shadows.
- **Don't** recolour or box a company's logo.
- **Don't** use the dashed frame for anything that is not synthetic data.
- **Don't** add a dark theme.
