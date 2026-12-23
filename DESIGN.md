---
name: Onhold
description: A white ratings chart for customer support in black, white and one yellow. Capsule rows of companies with their own logos, discs for what answers first, every fact keyed to its source.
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
  person-wash: "#fff7db"
  open: "#0b7a3b"
  closed: "#c0341d"
  rate-5: "#14130f"
  rate-4: "#5a574e"
  rate-3: "#8f8b80"
  rate-2: "#b7b2a5"
  rate-1: "#d3cec1"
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
    fontSize: "4.5rem"
    fontWeight: 800
    lineHeight: 1.05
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
  rail-thin:
    height: "6px"
  reach-bead:
    backgroundColor: "{colors.paper-3}"
    rounded: "{rounded.pill}"
    height: "10px"
  reach-bead-tall:
    height: "20px"
  tag:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-2}"
    typography: "{typography.micro}"
    rounded: "{rounded.chip}"
    padding: "5px 14px"
  tag-sign:
    backgroundColor: "{colors.person}"
    textColor: "{colors.person-ink}"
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
  table-row:
    backgroundColor: "{colors.paper-1}"
    typography: "{typography.small}"
    rounded: "{rounded.row}"
    padding: "24px 18px"
  table-row-hover:
    backgroundColor: "{colors.paper-2}"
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
  filter-chip:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-2}"
    typography: "{typography.small}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "42px"
  filter-chip-pressed:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-0}"
  tip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-3}"
    typography: "{typography.micro}"
    rounded: "16px"
    padding: "13px 18px 14px"
---

# Design System: Onhold

## Overview

**Creative North Star: "The Printed Departure Board"**

Onhold reads like a clean printed board: white paper, black ink, one yellow. The yellow comes from the pause mark in the wordmark, and everything else steps back so it can work. A visitor finds one company by its logo, reads across its capsule row, and knows whether the line is open and whether a person, a menu or an AI picks up first. The home page is a ratings chart, not a feed of review cards.

Everything on screen is either a sourced fact, a public-record figure, or a clearly fenced sample. The look exists to keep those three apart. Solid marks mean "a source confirms this". Dashed and hatched marks mean "no source confirms this". The dashed, hatched frame means "this is synthetic sample data". Colour is spent on meaning only: yellow for a person, green and red for whether a line is open, and the companies' own logos in their own colours.

Space does the separating. This is for everyday visitors, so groups get room before they get containers, and text is never set smaller to fit more in. Surfaces are told apart by a warm tint, not outlines. Everything that can be a capsule is one, marks are discs, and bars are pill segments. Words are labels, not sentences. Motion is limited to quick colour changes and a small press on buttons.

**Key Characteristics:**
- Light only. White page, three warm paper tints, black ink in three strengths, no card borders.
- Black is the accent: the current page, a pressed tab, the floating sub-nav, hover labels and quiet button outlines.
- One typeface for words and figures: M PLUS Rounded 1c at 500, 700 and 800, with tabular numerals.
- Capsules, discs and beads. Radii are pill (999px), well (20px), row (24px) and panel (32px).
- Three role discs told apart by symbol and fill: yellow person, ringed menu, black AI.
- Company logos stand free, with no tile or disc behind them.
- One capsule rail for every 0 to 100 measure. Unconfirmed points are hatched, not hidden.
- Every fact carries a small numbered key that jumps to its source.
- Synthetic data always wears the dashed, hatched SAMPLE frame, and nothing else does.

## Colors

White paper, black ink, one yellow with one job, two status colours, and a five-step rating ramp in warm greys. There is no blue and no violet in the interface; the only other colours on a page belong to company logos.

### Primary
- **Signage Yellow** (`person`, #ffd447): a person, and the Call action. Fills the person disc, route discs, the Call button, the "Reach a person" tag and the wordmark tile. Also text selection, the "now" tick on week strips and the "checked" marker on the time axis; both ticks carry a black outline so they show on white. Text on yellow is always ink. Hover deepens it to `person-hover` (#f7c51f). A source key turns yellow on hover. Yellow is never text or a thin line on white.
- **Person Wash** (`person-wash`, #fff7db): the surface of anything that leads to a person.

### Tertiary
- **Line Open Green** (`open`, #0b7a3b): the line is open now. Status text and a filled dot.
- **Line Closed Red** (`closed`, #c0341d): the line is closed now. Status text and a hollow ring.

### Neutral
- **Paper 0** (#ffffff): the page, fields, quiet buttons.
- **Paper 1** (#f8f7f3): cards, capsule rows, the industry tab track, the live pill.
- **Paper 2** (#efede6): hover rows, tags, filter chips, a targeted source.
- **Paper 3** (#dcd8cd): rail and bead tracks, source keys, empty rating cells, yes and partly discs.
- **Line** (#e6e3da): grid lines inside the dot plot only. It is not a divider colour.
- **Edge** (#8f8b80): the outline of a form field.
- **Ink** (#14130f): main text, confirmed values, rail and bead fill, and every selected or active state. Also the focus ring.
- **Ink 2** (#4a4841): secondary text, labels, notes.
- **Ink 3** (#69665d): the quietest text, dashed "not confirmed" outlines, hatching, route legs. 4.9:1 on Paper 2, so it is safe for text there but not on Paper 3.
- **Rating ramp** (`rate-1` #d3cec1, `rate-2` #b7b2a5, `rate-3` #8f8b80, `rate-4` #5a574e, `rate-5` #14130f): one hue, five steps, used on histogram bars, share segments, swatches and review profile bars.

### Named Rules

**The One Job Rule.** Yellow is a person and the Call action, and nothing else. Everything automated is black and white. If yellow would land on something that is not a person or a way to one, use ink.

**The Status Only Rule.** Green and red appear only on live open and closed line status. They never mean good or bad, success or failure, up or down.

**The Darkest Is Best Rule.** Ratings use the one-hue ramp from `rate-1` to `rate-5`, where the darkest step is the best score. The ramp colours marks only (bars, beads, swatches), never text.

**The Flavor Rule.** A surface that leads to a person takes the flat Person Wash, through `data-flavor="person"`. Every other flavor (`menu`, `ai`, `unknown`, `plain`) is plain Paper 1, and the disc says what it is. A chart row is washed only when a person answers its phone first. In a guide, the "Reach a person" lane is always washed and the "Without a person" lane never is. No gradients.

**The Shape First Rule.** No meaning rests on colour alone. Each role has its own symbol and its own fill (solid yellow, ringed, solid black), closed status is a hollow ring while open is a filled dot, and outcomes differ by fill pattern (solid, striped, outlined) in one colour.

## Typography

**Display, Body and Figure Font:** M PLUS Rounded 1c (SIL OFL 1.1, self-hosted WOFF2, weights 500, 700 and 800), falling back to `ui-rounded`, Hiragino Maru Gothic ProN and the system sans. A rounded signage face from the maru gothic tradition. Its figures share one width, and it is not another brand's voice.

Base weight is 500, labels are 700, headings and figures are 800. `strong` is 700. Body text uses tabular numerals throughout; a figure that is data takes the `.num` class (800, tabular). Headings balance their lines; paragraphs use pretty wrapping.

### Hierarchy
- **Display** (800, 3.5rem, 1.1, -0.015em): the company name on a company page, and the big score in the key panels and ratings. Drops to H1 size at 760px and under.
- **H1** (800, 2.5rem, 1.15, -0.015em): the charter sentence and page headings. The charter sets it at 1.3 line height so the inline discs fit.
- **H2** (800, 2rem, 1.15, -0.01em): section headings.
- **H3** (700, 1.375rem, 1.15): sub-section headings. Sub-heads inside sections use the same size at 800.
- **Lead** (500, 1.125rem, 1.5): the mission line; company names in chart rows use this size at 800.
- **Body** (500, 1rem, 1.6): running text. Prose is capped between 60ch and 72ch.
- **Small** (700 for labels, 500 for notes, 0.9375rem): nav, tabs, chips, table cells, status, supporting text.
- **Micro** (700 for column heads and tags, 500 for notes, 0.875rem): column heads, tags, axis labels, hover labels, source metadata. The smallest running text.
- **Figure** (800, tabular): data figures at whatever size the context needs. Shipped sizes: 1.125rem rating in a row, 1.375rem Reach score in a row, 1.75rem rating capsule, 2.5rem benchmark value, 3.5rem overall rating, 4.5rem Reach score (line height 1.05), and the main phone number at `clamp(1.875rem, 12.8vw - 0.625rem, 4rem)`.
- **Sample label** (800, 0.6875rem, 0.08em, uppercase): the SAMPLE tag only.

### Named Rules

**The One Face Rule.** Words and figures are set in M PLUS Rounded 1c. A figure that is data is weight 800 with tabular numerals at every size. Sample figures are the single exception: they drop to weight 700 and Ink 2 so they visibly step back from sourced ones.

**The Labels Not Sentences Rule.** On-page text is labels. A longer remark lives in a hover label, in a folded `<details class="more">`, or on the method page.

## Layout

- **Container:** one centred wrap, 1320px max, 44px side padding (20px at 640px and under).
- **Spacing scale:** 4, 10, 16, 24, 32, 44, 72, 128px. At 760px and under the same tokens step down to 4, 8, 14, 20, 24, 32, 60, 88px, so spacing changes in one place. Cards pad 44px (24px on phones). Sections on a company page are 128px apart (60px on phones).
- **Chart grid:** one fixed-layout table whose header and rows share one column grid: logo and name 23.5%, Reach 14%, phone line 21.5%, two symbol columns at 6.5% each, direct route 13.5%, rating 14.5%. Rows are capsules 14px apart with 26px by 14px cell padding and 30px at the leading edge.
- **Chart on small screens (900px and under):** each row opens into a card with the logo and name on top, then Reach at full width, status, and the symbols with their labels underneath. Items are 28px apart and cards 18px apart. Column headings are hidden, so a select takes over sorting, and the industry tabs scroll sideways on one row.
- **Company page:** the hero opens with the logo beside the company name, then a main card plus a 420px Reach card (single column at 1120px and under); once a company has real reports, a rating capsule spans both underneath. The guide's two lanes follow. A black pill sub-nav floats 12px from the top while sections scroll. Tables are capsule rows that open into 2-column cards at 1260px and under (reviews at 1200px, ratings breakdowns stack at 1280px).
- **Method page:** a 200px sticky contents list plus a 72ch body, stacking at 900px. **Report page:** stacks at 960px.
- **Touch targets:** buttons and fields are 52px tall (small button 42px, industry tab 44px, filter chip 42px, form chip 44px, rating cell 44px, sort heading 32px). Source keys are 20px chips with a 24px hit area. Bar segments extend their hit area 9px above and below.

## Elevation & Depth

Tonal. Layers are separated by tone: Paper 0 for the page, Paper 1 for cards and rows, Paper 2 for hover and quiet controls, Paper 3 for tracks. Cards and rows carry no border and no shadow.

Two surfaces float over content and are the only ones with a drop shadow: the company page sub-nav and the hover label. Neither is translucent.

**Shadow Vocabulary**
- **Float, sub-nav** (`0 8px 24px rgb(20 19 15 / 0.2)`): the pill sub-nav that rides over sections.
- **Float, hover label** (`0 8px 24px rgb(20 19 15 / 0.22)`): the hover label, which is solid ink with white text.
- **Rings** (`inset 0 0 0 1.5px` or `2px`): draw shapes, not depth. The hollow closed-status dot, the unknown-status dot, the unresolved outcome swatch, the unconfirmed bead, and the selected choice card (`inset 0 0 0 2px` Ink).
- **Knockouts** (`0 0 0 2px` or `3px` in the surface colour): separate overlapping chart marks from what is under them (dot plot marks, time-axis dots, the benchmark average tick).

Motion is small and quick: 160ms transitions on colour and background with `cubic-bezier(0.16, 1, 0.3, 1)`, a 0.97 press scale on buttons and form chips, and a 140ms entry on the hover label. There is no page-load choreography. Under `prefers-reduced-motion: reduce` every transition and animation collapses.

### Named Rules

**The Tone Not Outline Rule.** Tell surfaces apart by ink step, never by a border. A solid outline belongs to a control (a field, a quiet button) or the menu disc, never to a card; a dashed outline always means "sample" or "not confirmed".

## Shapes

- **Radii:** pill (999px) for buttons, nav links, fields, chips, tags, sort headings, source keys, rails and bars. Well (20px) for textareas, notices and targeted list items. Row (24px) for table rows, choice cards and list items. Panel (32px) for cards and for rows once they open into cards. Marks are full circles.
- **Solid, dashed, hatched:**
  - *Solid* fill or line: a source confirms it.
  - *Dashed* outline (1.5px, Ink 3): no source confirms it. Used on the "not confirmed" disc, the week thumbnail when hours are unknown, dashed route legs and the "not asked" stub in a review profile.
  - *Hatched* fill (135-degree Ink 3 stripes): points no source could settle, on a rail or a Reach bead.
- **Icons:** one authored set on a 24px grid. Interface icons are 1.9px strokes with round caps and joins. The three role symbols are solid fills so they still read at 15px.
- **Focus:** 2px ink outline at 3px offset on every interactive element (1px offset on fields, 2px on chart marks). On the black sub-nav it is yellow and sits inside the pill.

### Named Rules

**The Capsule Rule.** Everything that can be a capsule is one: buttons, nav links, fields, chips, tags, sort headings, source keys, filter chips and table rows. Marks are discs. Bars are pill segments ("beads") with a 4px gap, never one square-ended block.

**The Sample Frame Rule.** The dashed frame with a wide faint hatch (1.5px dashed Ink 3 at 70%, 135-degree stripes every 11px at 9%) is reserved for synthetic sample data: the `.fence` block, the SAMPLE tag and the sample notice. Figures inside drop to weight 700 and Ink 2, and rows inside become an 80% Paper 2 wash so the hatch still reads. A dashed outline with no hatch means "not confirmed": the unknown disc, and the coverage note on a company page whose own support pages could not be read.

## Components

### Role discs
What answers first, as a disc.
- **Person:** solid head-and-shoulders figure in ink on a Signage Yellow disc.
- **Menu:** solid 3 by 3 keypad of dots in ink on a white disc with a 2px ink ring.
- **AI:** solid four-point spark in white on a black disc.
- **Not confirmed:** no fill, 1.5px dashed Ink 3 outline, a stroked question mark.
- **Yes / Partly / No:** tick or dash on a Paper 3 disc, cross in an empty 1.5px `rate-2` outline. Used for the Reach checks and the yes or no columns.
- Sizes: 40px with a 21px icon; small 30px with a 16px icon. Every disc has a text label, visible or for screen readers, and a hover label. The key above the chart shows all four with their names.

### Company logos
The company's own mark in its own colours, standing free: no tile, disc, border or tint. `Logo.astro` reads `src/assets/logos/<slug>.svg`; `SOURCES.md` beside the files records where each came from. The symbol alone is used where the brand has one, the wordmark where it does not (Capital One, Xfinity).
- **Chart rows:** centred in a 64 by 42px box so the names line up in a column, 18px from the name.
- **Company page:** 76px tall beside the h1, at its natural width up to 168px (52px tall and 112px wide on phones).
- The name always sits next to the logo, so the image is decorative to screen readers.
- With no file on hand, the first letter of the name holds the place in Ink 2.

### Buttons
- **Call (primary):** yellow capsule, ink text, 52px tall, 26px side padding, weight 800 at 1rem, 18px icon, 9px gap. Hover deepens to #f7c51f. Press scales to 0.97.
- **Quiet:** white capsule, ink text, 1.5px ink outline. Hover fills ink with white text.
- **Small:** 42px tall, 18px side padding, small text.
- **Disabled:** 45% opacity, not-allowed cursor, no press.

### Navigation
- **Top bar:** no background, 56px tall. Wordmark (28px yellow tile with two dark pause bars, 800, 1.375rem), nav pills, and a search capsule on the right (up to 300px wide, 48px tall, search icon inside).
- **Nav pills:** small at 700, Ink 2, 10px by 18px padding. Hover fills Paper 1; the current page fills ink with white text. At 860px and under the nav drops to its own row.
- **Industry tabs:** one Paper 1 capsule with 4px padding holding 44px pill tabs. The pressed tab is Ink with Paper 0 text.
- **Floating sub-nav** (company page): one solid ink capsule of Paper 3 links that sticks 12px from the top, with the sub-nav float shadow. Hover fills Ink 2 with white text.
- **Live pill:** a 46px Paper 1 capsule with a 9px dot that turns green when lines are open, and a count in words.

### Capsule-row tables
Every row is a capsule in Paper 1 with 24px corners, 12px apart, 24px by 18px cell padding and 30px at both ends. There are no rules between rows. Column heads are micro at 700 in Ink 3. A sortable heading is a pill button with a two-way arrow that turns into a single arrow on the sorted column; where headings are hidden on phones, a select does the same job. Chart rows are whole-row links that fill Paper 2 on hover. Below the row width, each row opens into a card with the column name above each value.

### Rail
The single component for every 0 to 100 measure. A 10px capsule track in Paper 3; the value fills from the left in Ink. A second stretch, starting where the fill ends, is hatched (135-degree Ink 3 stripes at 70%, 3px gap, 1.5px stripe) for points no source could settle. The thin variant is 6px.

### Reach bar
The Reach score drawn check by check: one bead per check, as wide as the points that check can earn, always in the same order, 4px apart. Earned points fill each bead from its own left edge in Ink. Looked for and not found stays Paper 3. Not confirmed is hatched with a 1.5px ring and never counted. 12px tall in rows, 20px in the Reach card. Each bead has a hover label and is reachable by arrow keys; in the Reach card a bead and its check row highlight together.

### Week strip and week thumbnail
Opening hours drawn to scale. Seven rows (M to S), each a track that stands for 24 hours; staffed time is filled by percentage of the day, so length equals time. Today's row is ink, the others `rate-3`, with a 2px yellow "now" tick outlined in ink. The full strip has 9px rows 6px apart, a day letter per row and an axis reading 12a, 6a, 12p, 6p, 12a, 340px max. The thumbnail in a chart row is 84px wide with 3px rows. Unknown hours show a dashed outline (10px corners) in the thumbnail, not an empty week. In the call card the full strip is still drawn, with every track in the fine "not confirmed" hatch, so the card keeps its shape when a company publishes no hours.

### Route line
The signature of the company page: an ordered row of stops (you, what answers first, the person at the end). Each stop is a 40px disc with a small label at 800 and an optional micro sub-label. The leg into each stop is a 3px rounded line at disc mid-height: solid when a source confirms that step, dashed (6px on, 6px off) when none does.

### Guide lanes
The guide on a company page is two cards side by side (1.2 to 1), the first washed yellow and the second neutral, with what reports say directly beneath each. Side by side the columns share their rows, so both lanes end on one line and both evidence blocks start on the next; one column on screens under 960px. A lane's title is a 40px role disc plus an h3. "Reach a person" is an ordered list of routes, most direct first, with no numerals: each row is a 44px disc holding the icon of its tier, the title at lead size and 700 (a phone number in the numeral voice), a small Ink 2 line of detail, the action beside them (Call in yellow, Open or Details as quiet buttons), then the tier tag, the front-door glyph when a menu or assistant answers first, and hours. A documented shortcut sits in a 20px-corner deeper yellow well, in the source's words. The row that is only there because nothing quicker is documented draws its disc as an outline. "Without a person" lists requests as rows of small yes or partial glyph, label and a quiet link button to where the request starts, then the assistant with its surfaces as tags, then the requests that need a person and the ones no source covers. On a phone a route's action drops directly under its title, and a request's link shrinks to a 44px arrow disc with the host as small text under the label. Beneath each lane, report evidence sits in a card, or in the Sample fence while reports are synthetic: a capsule-bar tally of how reporters got through, and an outcome share bar with the automation rating. The guide never states that reports change it.

### Route tier marks
Each of the six tiers of route has one name and one icon (Person answers, Call back, Shortcut, Chat handover, Staffed channel, Main line), used unchanged in the guide's tags, the chart's Direct route column, its key and the method page. In the chart the cell is a 40px yellow disc with an ink icon plus the name at small and 700, linking to the company's guide; the "Main line" tier is an Ink 3 outline disc. When the first route of a guide is not the main line, the call card carries a "Most direct" sign tag with the route's name, linking to the guide.

### Loop
The landing page's statement of the product's two halves, drawn as a two-stop route: a Ratings capsule, an arrow, a Guides capsule, equal widths. Each is an 88px Paper 1 capsule link holding a mark from the product's own vocabulary (pips for Ratings; a ring, a leg and a person disc for Guides), its name at lead size and 800 and one short caption beside it. No inner button: the capsule is the link. On a phone the captions drop and both capsules stay on one row at 52px.

### Ratings marks
- **Pips:** a five-disc meter (10px, 16px large) that fills left to right, with a partial disc for a fractional average.
- **Shares:** a 14px bar of pill segments on the rating ramp, one per rating step, as wide as its share.
- **Histogram:** five rows, one capsule bar per rating step in its ramp colour, with the count as text.
- **Outcomes:** solid Ink for resolved, striped Ink 2 for partly, a 1.5px Ink 3 ring for unresolved.
- **Review profile:** five small bars, one per dimension, as tall as its rating; "not asked" is a dashed stub, never a zero.
- **Dot plot:** marks on thin Paper 3 axes with Line grid lines; yellow circles reached a person, black diamonds were automation only, and every mark has a 1.5px ink outline. Fill pattern carries the outcome.
- Every sample chart carries the SAMPLE tag in the figure itself.

### Source keys
Small numbered capsules after a fact: 20px tall, Paper 3 with Ink 2 numerals at 0.6875rem and 800. Each links to the matching entry in the numbered source list at the foot of the page, which fills Paper 2 when targeted. Hover turns the key yellow. The hit area extends 2px on every side.

### SAMPLE tag, fence and notice
The tag is a small uppercase capsule with a 1.5px dashed Ink 3 border and a hatched background (135-degree stripes, 4px gap, 1px stripe at 22%). It sits next to every figure, heading and chart that is sample-derived. The fence wraps a whole block of sample data: dashed border, 32px corners, 32px padding, wide faint hatch. The notice is a dashed 20px-corner strip that says in a few words what the sample is. Sample figures never sit in a company page's first screen: the rating capsule under the hero appears only for real reports.

### Hover labels
One floating label serves every mark: the value at 1rem and 800, what it is at 700, and optional further lines, in solid ink with white and Paper 3 text and 16px corners. It shows on pointer hover, keyboard focus and touch. Marks in a group share one tab stop and the arrow keys move between them. The hovered mark gets a 2px Ink outline. A hover label never holds information the page does not also show as text or in a table. The label sits above its mark, or below when there is no room. Inside a host marked `data-tip-side="left"` (the Reach card) it sits beside the host, so it never covers the score or the check rows it explains.

### Folded remarks
`<details class="more">`: a 34px Paper 2 pill summary in micro at 700 with a chevron that flips when open, and a 60ch paragraph underneath.

### Tags and filter chips
- **Tag:** Paper 2 capsule, Ink 2 text, micro at 700, 5px by 14px padding. **Sign tag:** yellow with ink text, used for "Reach a person" and "Most direct".
- **Filter chip:** 42px Paper 2 capsule, small at 700, with a count at 70% opacity. Hover fills Paper 3. Pressed inverts to Ink with Paper 0 text.

### Cards
Paper 1, 32px corners, 44px padding, no border, no shadow. Used for the call card, the Reach card, the chat card, the key panels and benchmark cards. The call and chat cards take a flavor. Lists inside a card are pill rows that fill Paper 2 on hover, not nested cards.

### Inputs
- **Field:** 52px white capsule, 20px side padding, 1.5px Edge border that turns ink on hover. Focus is the 2px ink outline at 1px offset. Placeholder in Ink 3. Textareas take 20px corners; selects carry an ink chevron on the right.
- **Form chips:** 44px Paper 1 capsules, small at 700. Selected inverts to Ink with Paper 0 text.
- **Choice cards:** Paper 1 with 24px corners. Selected fills Paper 2 with a 2px Ink ring.
- **Rating cells:** five 44px discs numbered 1 to 5 that fill up to the one picked.
- **Slider:** a 12px capsule track that fills to a 28px Ink disc (Ink 2 fill for the automation share), with its value shown as a figure above. Until it is moved there is no thumb and the track is hatched, so an untouched slider never reads as 50%.
- **Form error:** a 20px-corner block with a 1.5px Ink 2 outline listing what is missing. It does not use red, which means only "line closed".

### Line status
A 9px dot plus small text at 700. Open: filled green dot, green text. Closed: hollow red ring, red text. Hours not published: hollow Ink 3 ring, Ink 2 text. When only published hours are known the dot is hidden. A micro detail line underneath gives the next change.

## Do's and Don'ts

### Do:
- **Do** show what answers first with the person, menu or AI disc, and always pair it with a text label.
- **Do** wash a surface yellow with `data-flavor="person"` when it leads to a person, and leave every other surface neutral.
- **Do** put the company's logo beside its name in the chart and on its own page, free of any container.
- **Do** use black for whatever is selected, current or floating.
- **Do** build guide rows only from cited facts, and keep report-derived figures in their own block under the lane, fenced while they are sample data.
- **Do** draw controls, tags, keys and table rows as capsules (999px), marks as discs, and bars as pill segments.
- **Do** separate surfaces with space first, then the four paper steps. Rows are capsules 12 to 14px apart.
- **Do** put every 0 to 100 measure on the capsule rail, and hatch the stretch that could not be confirmed instead of leaving it out.
- **Do** put a numbered source key after every sourced fact, linked to the source list on the same page.
- **Do** tag every sample-derived figure, heading and chart with SAMPLE in the figure itself, and fence any block of sample data.
- **Do** set figures in the same face at 800 with tabular numerals (`.num`).
- **Do** draw time to scale. Hours belong on the week strip, where length equals time.
- **Do** make tables sort by column heading, with a select on phones where headings are hidden.
- **Do** give chart marks a hover label that works by pointer, touch and keyboard, and keep the same values on the page as text or in a table.
- **Do** keep text to labels. Put a longer remark in a hover label, a folded `<details class="more">`, or the method page.
- **Do** space company-page sections 128px apart (60px on phones) and pad cards 44px (24px on phones). When something new will not fit, give it a row or fold it away; do not tighten the spacing.

### Don't:
- **Don't** draw hairline rules between the rows of a list or table. Rows are separate capsules.
- **Don't** put a border on a card or nest a card inside a card.
- **Don't** use gradient text.
- **Don't** use glass or blur. Floating surfaces are opaque.
- **Don't** use side-stripe accents on cards, rows or callouts.
- **Don't** use emoji or unicode characters as icons. Use the authored icon set.
- **Don't** add a second typeface, for figures or for anything else.
- **Don't** use yellow (#ffd447) as decoration, or for text, thin lines or focus rings on white, where it cannot be seen.
- **Don't** add blue, violet or navy to the interface. Company logos are the only place other colours appear.
- **Don't** recolour, distort or box a company's logo, or use one as decoration.
- **Don't** use green (#0b7a3b) or red (#c0341d) for anything except live open and closed line status.
- **Don't** put a rating ramp colour on text. The ramp is for marks.
- **Don't** tell roles or states apart by colour alone. Change the symbol or the fill pattern.
- **Don't** use the dashed, hatched sample frame for anything that is not synthetic data.
- **Don't** hide a value in a hover label that the page does not also show.
- **Don't** add page-load choreography. Motion is 160ms state changes and a 0.97 press.
- **Don't** add a dark theme. The system is light only (`color-scheme: light`).
