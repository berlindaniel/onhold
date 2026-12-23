---
name: Onhold
description: A night-board ratings chart for customer support. Capsule rows of companies, discs for what answers first, every fact keyed to its source.
colors:
  ink-0: "#0a0f1e"
  ink-1: "#111830"
  ink-2: "#18223f"
  ink-3: "#26335a"
  line: "#222d4d"
  bone: "#f2f4fb"
  bone-2: "#b3bcd6"
  bone-3: "#8490b3"
  person: "#ffd447"
  person-hover: "#ffe07a"
  person-ink: "#1c1600"
  menu: "#6ccbff"
  ai: "#bda4ff"
  open: "#4fe08d"
  closed: "#ff8073"
  rate-5: "#f2f4fb"
  rate-4: "#b3bcd6"
  rate-3: "#8490b3"
  rate-2: "#5f6c9c"
  rate-1: "#424f80"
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
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  h3:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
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
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.5
  micro:
    fontFamily: "M PLUS Rounded 1c, ui-rounded, Hiragino Maru Gothic ProN, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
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
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
  s-7: "56px"
  s-8: "96px"
components:
  button-call:
    backgroundColor: "{colors.person}"
    textColor: "{colors.person-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 22px"
    height: "48px"
  button-call-hover:
    backgroundColor: "{colors.person-hover}"
  button-quiet:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.bone}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 22px"
    height: "48px"
  button-quiet-hover:
    backgroundColor: "{colors.ink-3}"
  button-small:
    typography: "{typography.small}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "38px"
  glyph:
    textColor: "{colors.bone-3}"
    rounded: "{rounded.pill}"
    size: "36px"
  glyph-small:
    rounded: "{rounded.pill}"
    size: "26px"
  glyph-person:
    textColor: "{colors.person}"
  glyph-menu:
    textColor: "{colors.menu}"
  glyph-ai:
    textColor: "{colors.ai}"
  rail:
    backgroundColor: "{colors.ink-3}"
    rounded: "{rounded.pill}"
    height: "10px"
  rail-thin:
    height: "6px"
  reach-bead:
    backgroundColor: "{colors.ink-3}"
    rounded: "{rounded.pill}"
    height: "10px"
  reach-bead-tall:
    height: "20px"
  tag:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.bone-2}"
    typography: "{typography.micro}"
    rounded: "{rounded.chip}"
    padding: "4px 12px"
  tag-sign:
    backgroundColor: "{colors.person}"
    textColor: "{colors.person-ink}"
  sample:
    textColor: "{colors.bone}"
    typography: "{typography.sample-label}"
    rounded: "{rounded.pill}"
    padding: "3px 10px"
  source-key:
    backgroundColor: "{colors.ink-3}"
    textColor: "{colors.bone-2}"
    rounded: "{rounded.pill}"
    padding: "0 5px"
    height: "20px"
  source-key-hover:
    backgroundColor: "{colors.person}"
    textColor: "{colors.person-ink}"
  panel:
    backgroundColor: "{colors.ink-1}"
    rounded: "{rounded.panel}"
    padding: "32px"
  table-row:
    backgroundColor: "{colors.ink-1}"
    typography: "{typography.small}"
    rounded: "{rounded.row}"
    padding: "16px"
  table-row-hover:
    backgroundColor: "{colors.ink-2}"
  field:
    backgroundColor: "{colors.ink-1}"
    textColor: "{colors.bone}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  nav-link:
    textColor: "{colors.bone-2}"
    typography: "{typography.small}"
    rounded: "{rounded.pill}"
    padding: "9px 16px"
  nav-link-current:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.bone}"
  segment:
    textColor: "{colors.bone-2}"
    typography: "{typography.small}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "40px"
  segment-pressed:
    backgroundColor: "{colors.bone}"
    textColor: "{colors.ink-0}"
  filter-chip:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.bone-2}"
    typography: "{typography.small}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "38px"
  filter-chip-pressed:
    backgroundColor: "{colors.bone}"
    textColor: "{colors.ink-0}"
  tip:
    backgroundColor: "{colors.ink-0}"
    textColor: "{colors.bone-2}"
    typography: "{typography.micro}"
    rounded: "16px"
    padding: "10px 14px 11px"
---

# Design System: Onhold

## Overview

**Creative North Star: "The Night Departure Board"**

Onhold reads like an airport board at night, softened. A deep navy field, pale text, one rounded signage face, and a small set of discs you can tell apart at a glance. A visitor finds one company, reads across its capsule row, and knows whether the line is open and whether a person, a menu or an AI picks up first. The home page is a ratings chart, not a feed of review cards.

Everything on screen is either a sourced fact, a public-record figure, or a clearly fenced sample. The look exists to keep those three apart. Solid marks mean "a source confirms this". Dashed and hatched marks mean "no source confirms this". The dashed, hatched frame means "this is synthetic sample data". Colour is spent on meaning only: three role hues for what answers first, green and coral for whether a line is open, and a one-hue ramp for ratings.

Surfaces are told apart by tone, not outlines. Cards have no border and deep corners. Everything that can be a capsule is one, marks are discs, and bars are pill segments. Words are labels, not sentences. Motion is limited to quick colour changes and a small press on buttons.

**Key Characteristics:**
- Dark only. One navy field in four tonal steps, bone text in three steps, no card borders.
- One typeface for words and figures: M PLUS Rounded 1c at 500, 700 and 800, with tabular numerals.
- Capsules, discs and beads. Radii are pill (999px), well (20px), row (24px) and panel (32px).
- Three role discs (person, menu, AI) told apart by symbol first, hue second.
- A card takes the hue of what answers first there. No source, no hue.
- One capsule rail for every 0 to 100 measure. Unconfirmed points are hatched, not hidden.
- Every fact carries a small numbered key that jumps to its source.
- Synthetic data always wears the dashed, hatched SAMPLE frame, and nothing else does.

## Colors

A night field with pale text, three role hues that each have one job, two status colours, and a five-step rating ramp in the field's own hue.

### Primary
- **Signage Yellow** (`person`, #ffd447): a person, and the Call action. Fills the person disc, the Call button, the "To reach a person" tag and the wordmark tile. Also the focus ring, text selection, caret, the "now" tick on week strips and the "checked" marker on the time axis. Text on yellow is **Signage Ink** (`person-ink`, #1c1600). A yellow button lightens to `person-hover` (#ffe07a) on hover. A source key turns yellow on hover.

### Secondary
- **Keypad Blue** (`menu`, #6ccbff): a scripted menu or phone tree. The menu disc, the menu seat under "Who answers first", and the wash on a card where a menu answers first.
- **Spark Violet** (`ai`, #bda4ff): an AI assistant. The AI disc, the AI seat under "Who answers first", the "share handled by AI" slider, and the wash on a card where an AI answers first.

### Tertiary
- **Line Open Green** (`open`, #4fe08d): the line is open now. Status text and a filled dot.
- **Line Closed Coral** (`closed`, #ff8073): the line is closed now. Status text and a hollow ring.

### Neutral
- **Ink 0** (#0a0f1e): the page field, and the hover label.
- **Ink 1** (#111830): cards, capsule rows, fields, the industry tab track, the live pill.
- **Ink 2** (#18223f): hover rows, quiet buttons, tags, filter chips, the current nav pill, the floating sub-nav, a targeted source.
- **Ink 3** (#26335a): rail and bead tracks, source keys, hover on Ink 2 controls, empty rating cells.
- **Line** (#222d4d): grid lines inside the dot plot only. It is not a divider colour.
- **Bone** (#f2f4fb): main text, confirmed values, rail and bead fill, pressed tabs and chips.
- **Bone 2** (#b3bcd6): secondary text, labels, notes.
- **Bone 3** (#8490b3): the quietest text, dashed "not confirmed" outlines, hatching, route legs.
- **Rating ramp** (`rate-1` #424f80, `rate-2` #5f6c9c, `rate-3` #8490b3, `rate-4` #b3bcd6, `rate-5` #f2f4fb): one hue, five steps, used on histogram bars, share segments, swatches and review profile bars.

### Named Rules

**The One Job Rule.** Each role hue has one job: yellow is a person and the Call action, blue is a menu, violet is an AI. A role hue always sits beside its own symbol, so colour is never the only signal. If a hue would land on something that is not about that role, use bone.

**The Status Only Rule.** Green and coral appear only on live open and closed line status. They never mean good or bad, success or failure, up or down.

**The Brightest Is Best Rule.** Ratings use the one-hue ramp from `rate-1` to `rate-5`, where the brightest step is the best score. The ramp colours marks only (bars, beads, swatches), never text.

**The Flavor Rule.** A card takes a wash of the hue of what answers first there, through `data-flavor="person|menu|ai"`: a radial pool of the hue from the top right corner (20% at the corner, clear by 64%) over a 9% mix of the hue into Ink 1. Secondary text inside is tinted toward the hue (34% hue into Bone). Unknown or absent takes no hue at all: plain Ink 1 and Bone 2. The same hue reaches three more places at lower strength: a row of the chart takes a 7% mix of the hue of what answers its phone first (the full wash once the row becomes a card on a phone), and on a company page the "Who answers first" seat a channel lands in lights up with the wash. A guide's two lanes take a flavor by where they end: the "Reach a person" lane is always person, the "Without a person" lane is AI when the company's assistant is one and menu otherwise.

**The Shape First Rule.** No meaning rests on colour alone. Each role has its own symbol, closed status is a hollow ring while open is a filled dot, and outcomes differ by fill pattern (solid, striped, outlined) in one colour.

## Typography

**Display, Body and Figure Font:** M PLUS Rounded 1c (SIL OFL 1.1, self-hosted WOFF2, weights 500, 700 and 800), falling back to `ui-rounded`, Hiragino Maru Gothic ProN and the system sans. A rounded signage face from the maru gothic tradition. Its figures share one width, and it is not another brand's voice.

Base weight is 500, labels are 700, headings and figures are 800. `strong` is 700. Body text uses tabular numerals throughout; a figure that is data takes the `.num` class (800, tabular). Headings balance their lines; paragraphs use pretty wrapping.

### Hierarchy
- **Display** (800, 3.5rem, 1.1, -0.015em): the company name on a company page, and the big score in the key panels and ratings. Drops to H1 size at 760px and under.
- **H1** (800, 2.5rem, 1.15, -0.015em): the charter sentence and page headings. The charter sets it at 1.3 line height so the inline discs fit.
- **H2** (800, 1.75rem, 1.15, -0.01em): section headings.
- **H3** (700, 1.25rem, 1.15): sub-section headings. Sub-heads inside sections use the same size at 800.
- **Lead** (500, 1.125rem, 1.5): the mission line; company names in chart rows use this size at 800.
- **Body** (500, 1rem, 1.5): running text. Prose is capped between 60ch and 72ch.
- **Small** (700 for labels, 500 for notes, 0.875rem): nav, tabs, chips, table cells, status, supporting text.
- **Micro** (700 for column heads and tags, 500 for notes, 0.8125rem): column heads, tags, axis labels, hover labels, source metadata. The smallest running text.
- **Figure** (800, tabular): data figures at whatever size the context needs. Shipped sizes: 1.125rem rating in a row, 1.375rem Reach score in a row, 1.75rem rating capsule, 2.5rem benchmark value, 3.5rem overall rating, 4.5rem Reach score (line height 1.05), and the main phone number at `clamp(2.5rem, 1.2rem + 4.4vw, 4rem)`.
- **Sample label** (800, 0.6875rem, 0.08em, uppercase): the SAMPLE tag only.

### Named Rules

**The One Face Rule.** Words and figures are set in M PLUS Rounded 1c. A figure that is data is weight 800 with tabular numerals at every size. Sample figures are the single exception: they drop to weight 700 and Bone 2 so they visibly step back from sourced ones.

**The Labels Not Sentences Rule.** On-page text is labels. A longer remark lives in a hover label, in a folded `<details class="more">`, or on the method page.

## Layout

- **Container:** one centred wrap, 1200px max, 32px side padding (16px at 640px and under).
- **Spacing scale:** 4, 8, 12, 16, 24, 32, 56, 96px. Cards pad 32px (24px at 760px and under). Sections on a company page are 96px apart (56px at 760px and under). The key section on the home page pads 96px top and bottom (56px at 900px and under).
- **Chart grid:** one fixed-layout table whose header and rows share one column grid: name 18%, Reach 16%, phone line 24%, four symbol columns at 6.5% each, rating 16%. Rows are capsules 8px apart with 15px by 12px cell padding and 28px at the leading edge.
- **Chart on small screens (900px and under):** each row opens into a 4-column card (24px padding, 32px corners) with name and Reach on top, status full width, then the four symbols with their labels underneath. Column headings are hidden, so a select takes over sorting, and the industry tabs scroll sideways on one row.
- **Company page:** the hero is a main card plus a 400px Reach card (single column at 1000px and under); once a company has real reports, a rating capsule spans both underneath. The guide's two lanes follow. A pill sub-nav floats 12px from the top while sections scroll. Tables are capsule rows that open into 2-column cards at 1040px and under (reviews at 1100px).
- **Method page:** a 200px sticky contents list plus a 72ch body, stacking at 860px. **Report page:** stacks at 960px.
- **Touch targets:** buttons and fields are 48px tall (small button 38px, industry tab 40px, filter chip 38px, form chip 44px, rating cell 44px, sort heading 32px). Source keys are 20px chips with a 24px hit area. Bar segments extend their hit area 9px above and below.

## Elevation & Depth

Tonal. Layers are separated by tone: Ink 0 for the page, Ink 1 for cards and rows, Ink 2 for hover and quiet controls, Ink 3 for tracks. Cards and rows carry no border and no shadow.

Two surfaces float over content and are the only ones with a drop shadow: the company page sub-nav and the hover label. Neither is translucent.

**Shadow Vocabulary**
- **Float, sub-nav** (`0 8px 24px rgb(2 5 14 / 0.45)`): the pill sub-nav that rides over sections.
- **Float, hover label** (`0 6px 18px rgb(2 5 14 / 0.5)`): the hover label, which also has a 1.5px Ink 3 outline because it sits on Ink 1 cards in Ink 0.
- **Rings** (`inset 0 0 0 1.5px` or `2px`): draw shapes, not depth. The hollow closed-status dot, the unknown-status dot, the unresolved outcome swatch, the unconfirmed bead, and the selected choice card (`inset 0 0 0 2px` Bone).
- **Knockouts** (`0 0 0 2px` or `3px` in the surface colour): separate overlapping chart marks from what is under them (dot plot marks, time-axis dots, the benchmark average tick).

Motion is small and quick: 160ms transitions on colour and background with `cubic-bezier(0.16, 1, 0.3, 1)`, a 0.97 press scale on buttons and form chips, and a 140ms entry on the hover label. There is no page-load choreography. Under `prefers-reduced-motion: reduce` every transition and animation collapses.

### Named Rules

**The Tone Not Outline Rule.** Tell surfaces apart by ink step, never by a border. A solid outline on a surface is reserved for the hover label; a dashed outline always means "sample" or "not confirmed".

## Shapes

- **Radii:** pill (999px) for buttons, nav links, fields, chips, tags, sort headings, source keys, rails and bars. Well (20px) for textareas, notices and targeted list items. Row (24px) for table rows, choice cards and list items. Panel (32px) for cards and for rows once they open into cards. Marks are full circles.
- **Solid, dashed, hatched:**
  - *Solid* fill or line: a source confirms it.
  - *Dashed* outline (1.5px, Bone 3): no source confirms it. Used on the "not confirmed" disc, the week thumbnail when hours are unknown, dashed route legs and the "not asked" stub in a review profile.
  - *Hatched* fill (135-degree Bone 3 stripes): points no source could settle, on a rail or a Reach bead.
- **Icons:** one authored set on a 24px grid. Interface icons are 1.9px strokes with round caps and joins. The three role symbols are solid fills so they still read at 15px.
- **Focus:** 2px yellow outline at 3px offset on every interactive element (1px offset on fields, 2px on chart marks).

### Named Rules

**The Capsule Rule.** Everything that can be a capsule is one: buttons, nav links, fields, chips, tags, sort headings, source keys, filter chips and table rows. Marks are discs. Bars are pill segments ("beads") with a 3px gap, never one square-ended block.

**The Sample Frame Rule.** The dashed frame with a wide faint hatch (1.5px dashed Bone 3 at 70%, 135-degree stripes every 11px at 9%) is reserved for synthetic sample data: the `.fence` block, the SAMPLE tag and the sample notice. Figures inside drop to weight 700 and Bone 2, and rows inside become a 5% Bone wash so the hatch still reads. A dashed outline with no hatch means "not confirmed": the unknown disc, and the coverage note on a company page whose own support pages could not be read.

## Components

### Role discs
What answers first, as a disc. The disc is the role hue mixed 20% into Ink 1; the icon is the full role hue.
- **Person:** solid head-and-shoulders figure, Signage Yellow.
- **Menu:** solid 3 by 3 keypad of dots, Keypad Blue.
- **AI:** solid four-point spark, Spark Violet.
- **Not confirmed:** no fill, 1.5px dashed Bone 3 outline, a stroked question mark.
- **Yes / Partly / No:** tick on a Bone-tinted disc, dash on a Bone 2 disc, cross in an empty 1.5px Ink 3 outline. Used for the Reach checks and the yes or no columns.
- Sizes: 36px with a 20px icon; small 26px with a 15px icon. Every disc has a text label, visible or for screen readers, and a hover label. The key above the chart shows all four with their names.

### Buttons
- **Call (primary):** yellow capsule, Signage Ink text, 48px tall, 22px side padding, weight 800 at 1rem, 18px icon, 9px gap. Hover lightens to #ffe07a. Press scales to 0.97.
- **Quiet:** Ink 2 capsule, Bone text, no border. Hover fills Ink 3.
- **Small:** 38px tall, 16px side padding, small text.
- **Disabled:** 45% opacity, not-allowed cursor, no press.

### Navigation
- **Top bar:** no background, 56px tall. Wordmark (28px yellow tile with two dark pause bars, 800, 1.375rem), nav pills, and a search capsule on the right (up to 280px wide, 44px tall, search icon inside).
- **Nav pills:** small at 700, Bone 2, 9px by 16px padding. Hover fills Ink 1; the current page fills Ink 2 with Bone text. On phones the nav drops to its own row.
- **Industry tabs:** one Ink 1 capsule with 4px padding holding 40px pill tabs. The pressed tab is Bone with Ink 0 text.
- **Floating sub-nav** (company page): one Ink 2 capsule of pill links that sticks 12px from the top, with the sub-nav float shadow. Hover fills Ink 3.
- **Live pill:** a 38px Ink 1 capsule with a 9px dot that turns green when lines are open, and a count in words.

### Capsule-row tables
Every row is a capsule in Ink 1 with 24px corners, 6px apart, 16px cell padding and 24px at both ends. There are no rules between rows. Column heads are micro at 700 in Bone 3. A sortable heading is a pill button with a two-way arrow that turns into a single arrow on the sorted column; where headings are hidden on phones, a select does the same job. Chart rows are whole-row links that fill Ink 2 on hover. Below the row width, each row opens into a card with the column name above each value.

### Rail
The single component for every 0 to 100 measure. A 10px capsule track in Ink 3; the value fills from the left in Bone. A second stretch, starting where the fill ends, is hatched (135-degree Bone 3 stripes at 70%, 3px gap, 1.5px stripe) for points no source could settle. The thin variant is 6px.

### Reach bar
The Reach score drawn check by check: one bead per check, as wide as the points that check can earn, always in the same order, 3px apart. Earned points fill each bead from its own left edge in Bone. Looked for and not found stays Ink 3. Not confirmed is hatched with a 1.5px ring and never counted. 10px tall in rows, 20px in the Reach card. Each bead has a hover label and is reachable by arrow keys; in the Reach card a bead and its check row highlight together.

### Week strip and week thumbnail
Opening hours drawn to scale. Seven rows (M to S), each a track that stands for 24 hours; staffed time is filled by percentage of the day, so length equals time. Today's row is Bone, the others Bone 2 (Bone 3 in the thumbnail), with a 2px yellow "now" tick. The full strip has 8px rows, a day letter per row and an axis reading 12a, 6a, 12p, 6p, 12a, 340px max. The thumbnail in a chart row is 72px wide with 3px rows. Unknown hours show a dashed outline (10px corners) in the thumbnail, not an empty week. In the call card the full strip is still drawn, with every track in the fine "not confirmed" hatch, so the card keeps its shape when a company publishes no hours.

### Route line
The signature of the company page: an ordered row of stops (you, what answers first, the person at the end). Each stop is a 36px disc with a small label at 800 and an optional micro sub-label. The leg into each stop is a 3px rounded line at disc mid-height: solid when a source confirms that step, dashed (6px on, 6px off) when none does. Inside a flavored card the legs take the card's tint.

### Guide lanes
The guide on a company page is two flavored cards side by side (1.2 to 1) with what reports say directly beneath each. Side by side the columns share their rows, so both lanes end on one line and both evidence blocks start on the next; one column on screens under 960px. A lane's title is a 36px role disc plus an h3. "Reach a person" is an ordered list of routes, most direct first, with no numerals: each row is a 44px disc holding the icon of its tier, the title at lead size and 700 (a phone number in the numeral voice), a small tinted line of detail, the action beside them (Call in yellow, Open or Details as quiet buttons), then the tier tag, the front-door glyph when a menu or assistant answers first, and hours. A documented shortcut sits in a 20px-corner tinted well, in the source's words. The row that is only there because nothing quicker is documented draws its disc as an outline. "Without a person" lists requests as rows of small yes or partial glyph, label and a quiet link button to where the request starts, then the assistant with its surfaces as tags, then the requests that need a person and the ones no source covers. On a phone a route's action drops directly under its title, and a request's link shrinks to a 44px arrow disc with the host as small text under the label. Beneath each lane, report evidence sits in a card, or in the Sample fence while reports are synthetic: a capsule-bar tally of how reporters got through, and an outcome share bar with the automation rating. The guide never states that reports change it.

### Route tier marks
Each of the six tiers of route has one name and one icon (Person answers, Call back, Shortcut, Chat handover, Staffed channel, Main line), used unchanged in the guide's tags, the chart's Direct route column, its key and the method page. In the chart the cell is a 36px yellow-tinted disc plus the name at small and 700, linking to the company's guide; the "Main line" tier is an Ink 3 outline disc. When the first route of a guide is not the main line, the call card carries a "Most direct" sign tag with the route's name, linking to the guide.

### Loop
The landing page's statement of the product's two halves, drawn as a two-stop route: a Ratings capsule, an arrow, a Guides capsule, equal widths. Each is a 64px Ink 1 capsule link holding a mark from the product's own vocabulary (pips for Ratings; a ring, a leg and a person disc for Guides), its name at lead size and 800 and one short caption beside it. No inner button: the capsule is the link. On a phone the captions drop and both capsules stay on one row at 52px.

### Ratings marks
- **Pips:** a five-disc meter (10px, 16px large) that fills left to right, with a partial disc for a fractional average.
- **Shares:** a 12px bar of pill segments on the rating ramp, one per rating step, as wide as its share.
- **Histogram:** five rows, one capsule bar per rating step in its ramp colour, with the count as text.
- **Outcomes:** solid Bone for resolved, striped Bone 2 for partly, a 1.5px Bone 3 ring for unresolved.
- **Review profile:** five small bars, one per dimension, as tall as its rating; "not asked" is a dashed stub, never a zero.
- **Dot plot:** marks on thin Ink 3 axes with Line grid lines; mark shape (circle, diamond) carries the series, fill pattern carries the outcome.
- Every sample chart carries the SAMPLE tag in the figure itself.

### Source keys
Small numbered capsules after a fact: 20px tall, Ink 3 with Bone 2 numerals at 0.6875rem and 800. Each links to the matching entry in the numbered source list at the foot of the page, which fills Ink 2 when targeted. Hover turns the key yellow. The hit area extends 2px on every side.

### SAMPLE tag, fence and notice
The tag is a small uppercase capsule with a 1.5px dashed Bone 3 border and a hatched background (135-degree stripes, 4px gap, 1px stripe at 22%). It sits next to every figure, heading and chart that is sample-derived. The fence wraps a whole block of sample data: dashed border, 32px corners, 32px padding, wide faint hatch. The notice is a dashed 20px-corner strip that says in a few words what the sample is. Sample figures never sit in a company page's first screen: the rating capsule under the hero appears only for real reports.

### Hover labels
One floating label serves every mark: the value at 1rem and 800, what it is at 700, and optional further lines, in Ink 0 with a 1.5px Ink 3 outline and 16px corners. It shows on pointer hover, keyboard focus and touch. Marks in a group share one tab stop and the arrow keys move between them. The hovered mark gets a 2px Bone outline. A hover label never holds information the page does not also show as text or in a table. The label sits above its mark, or below when there is no room. Inside a host marked `data-tip-side="left"` (the Reach card) it sits beside the host, so it never covers the score or the check rows it explains.

### Folded remarks
`<details class="more">`: a 28px Ink 2 pill summary in micro at 700 with a chevron that flips when open, and a 60ch paragraph underneath. Inside a flavored card the pill and text take the card's tint.

### Tags and filter chips
- **Tag:** Ink 2 capsule, Bone 2 text, micro at 700, 4px by 12px padding. **Sign tag:** yellow with Signage Ink, used for "To reach a person".
- **Filter chip:** 38px Ink 2 capsule, small at 700, with a count at 70% opacity. Hover fills Ink 3. Pressed inverts to Bone with Ink 0 text.

### Cards
Ink 1, 32px corners, 32px padding, no border, no shadow. Used for the call card, the Reach card, the chat card, the key panels and benchmark cards. The call and chat cards take a flavor. Lists inside a card are pill rows that fill Ink 2 on hover, not nested cards.

### Inputs
- **Field:** 48px capsule in Ink 1, 20px side padding, transparent 1.5px border that turns Ink 3 on hover. Focus is the 2px yellow outline at 1px offset. Placeholder in Bone 3. Textareas take 20px corners; selects carry a Bone 2 chevron on the right.
- **Form chips:** 44px Ink 1 capsules, small at 700. Selected inverts to Bone with Ink 0 text.
- **Choice cards:** Ink 1 with 24px corners. Selected fills Ink 2 with a 2px Bone ring.
- **Rating cells:** five 44px discs numbered 1 to 5 that fill up to the one picked.
- **Slider:** a 12px capsule track that fills to a 28px Bone disc (violet fill for AI share), with its value shown as a figure above. Until it is moved there is no thumb and the track is hatched, so an untouched slider never reads as 50%.
- **Form error:** a 20px-corner block with a 1.5px Bone 2 outline listing what is missing. It does not use coral, which means only "line closed".

### Line status
A 9px dot plus small text at 700. Open: filled green dot, green text. Closed: hollow coral ring, coral text. Hours not published: hollow Bone 3 ring, Bone 2 text. When only published hours are known the dot is hidden. A micro detail line underneath gives the next change.

## Do's and Don'ts

### Do:
- **Do** show what answers first with the person, menu or AI disc, and always pair it with a text label.
- **Do** give a card the flavor of what answers first there with `data-flavor`, and leave it plain Ink 1 when nothing is confirmed.
- **Do** build guide rows only from cited facts, and keep report-derived figures in their own block under the lane, fenced while they are sample data.
- **Do** draw controls, tags, keys and table rows as capsules (999px), marks as discs, and bars as pill segments.
- **Do** separate surfaces with the four ink steps. Rows are capsules 6 to 8px apart.
- **Do** put every 0 to 100 measure on the capsule rail, and hatch the stretch that could not be confirmed instead of leaving it out.
- **Do** put a numbered source key after every sourced fact, linked to the source list on the same page.
- **Do** tag every sample-derived figure, heading and chart with SAMPLE in the figure itself, and fence any block of sample data.
- **Do** set figures in the same face at 800 with tabular numerals (`.num`).
- **Do** draw time to scale. Hours belong on the week strip, where length equals time.
- **Do** make tables sort by column heading, with a select on phones where headings are hidden.
- **Do** give chart marks a hover label that works by pointer, touch and keyboard, and keep the same values on the page as text or in a table.
- **Do** keep text to labels. Put a longer remark in a hover label, a folded `<details class="more">`, or the method page.
- **Do** space company-page sections 96px apart (56px on phones) and pad cards 32px.

### Don't:
- **Don't** draw hairline rules between the rows of a list or table. Rows are separate capsules.
- **Don't** put a border on a card or nest a card inside a card.
- **Don't** use gradient text.
- **Don't** use glass or blur. Floating surfaces are opaque.
- **Don't** use side-stripe accents on cards, rows or callouts.
- **Don't** use emoji or unicode characters as icons. Use the authored icon set.
- **Don't** add a second typeface, for figures or for anything else.
- **Don't** use a role hue (#ffd447, #6ccbff, #bda4ff) as decoration. Each one means its role.
- **Don't** use green (#4fe08d) or coral (#ff8073) for anything except live open and closed line status.
- **Don't** put a rating ramp colour on text. The ramp is for marks.
- **Don't** tell roles or states apart by colour alone. Change the symbol or the fill pattern.
- **Don't** use the dashed, hatched sample frame for anything that is not synthetic data.
- **Don't** hide a value in a hover label that the page does not also show.
- **Don't** add page-load choreography. Motion is 160ms state changes and a 0.97 press.
- **Don't** add a light theme. The system is dark only (`color-scheme: dark`).
