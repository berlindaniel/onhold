---
name: Onhold
description: A night-board ratings chart for customer support. Rows of companies, columns of plain symbols, every fact keyed to its source.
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
typography:
  display:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  h1:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  h2:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.4375rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.012em"
  h3:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.15
  lead:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  small:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.5
  micro:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.78125rem"
    fontWeight: 400
    lineHeight: 1.4
  numeral:
    fontFamily: "Atkinson Hyperlegible Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.01em"
  numeral-hero:
    fontFamily: "Atkinson Hyperlegible Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "4rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.04em"
  sample-label:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "0.07em"
rounded:
  chip: "7px"
  control: "12px"
  panel: "18px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
  s-7: "48px"
  s-8: "72px"
components:
  button-call:
    backgroundColor: "{colors.person}"
    textColor: "{colors.person-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 18px"
    height: "44px"
  button-call-hover:
    backgroundColor: "{colors.person-hover}"
  button-quiet:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.bone}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 18px"
    height: "44px"
  button-quiet-hover:
    backgroundColor: "{colors.ink-3}"
  button-small:
    typography: "{typography.small}"
    rounded: "10px"
    padding: "0 13px"
    height: "36px"
  glyph:
    textColor: "{colors.bone-3}"
    rounded: "9px"
    size: "32px"
  glyph-small:
    rounded: "{rounded.chip}"
    size: "24px"
  glyph-person:
    textColor: "{colors.person}"
  glyph-menu:
    textColor: "{colors.menu}"
  glyph-ai:
    textColor: "{colors.ai}"
  rail:
    backgroundColor: "{colors.ink-3}"
    rounded: "4px"
    height: "8px"
  rail-thin:
    height: "5px"
  tag:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.bone-2}"
    typography: "{typography.micro}"
    rounded: "{rounded.chip}"
    padding: "3px 9px"
  tag-sign:
    backgroundColor: "{colors.person}"
    textColor: "{colors.person-ink}"
  sample:
    textColor: "{colors.bone}"
    typography: "{typography.sample-label}"
    rounded: "5px"
    padding: "2px 7px"
  source-key:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.bone-2}"
    rounded: "5px"
    padding: "0 4px"
    height: "18px"
  panel:
    backgroundColor: "{colors.ink-1}"
    rounded: "{rounded.panel}"
  field:
    backgroundColor: "{colors.ink-0}"
    textColor: "{colors.bone}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "44px"
  nav-link:
    textColor: "{colors.bone-2}"
    typography: "{typography.small}"
    rounded: "10px"
    padding: "8px 12px"
  nav-link-current:
    backgroundColor: "{colors.ink-3}"
    textColor: "{colors.bone}"
  segment:
    textColor: "{colors.bone-2}"
    typography: "{typography.small}"
    rounded: "11px"
    padding: "0 14px"
    height: "38px"
  segment-pressed:
    backgroundColor: "{colors.bone}"
    textColor: "{colors.ink-0}"
---

# Design System: Onhold

## Overview

**Creative North Star: "The Night Departure Board"**

Onhold reads like an airport board at night. A deep navy field, pale text, heavy numerals, and a small set of symbols you can tell apart at a glance. A visitor finds one company, reads across the row, and knows whether the line is open and whether a person, a menu or an AI picks up first. The home page is a ratings chart, not a feed of review cards. There are no star averages and no opinion tiles.

Everything on screen is either a sourced fact, a public-record figure, or a clearly fenced sample. The look exists to keep those three apart. Solid shapes mean "a source confirms this". Dashed outlines mean "no source confirms this". Hatching means "there is no real data behind this". Colour is spent on meaning only: three role hues for what answers first, green and red for whether a line is open, and yellow for people and the thing to do next.

The system is flat. Depth comes from four steps of navy and 1px lines, not shadows. Motion is limited to quick colour changes on hover.

**Key Characteristics:**
- Dark only. One navy field in four steps, bone text in three steps.
- Three role symbols (person, menu, AI assistant) told apart by shape first, colour second.
- One rail component for every 0 to 100 measure. Unconfirmed points are hatched, not hidden.
- Time and routes are drawn, not described: a week strip to scale and a route line with solid and dashed legs.
- Every fact carries a small numbered key that jumps to its source.
- Synthetic data always wears a dashed, hatched SAMPLE tag.
- One numeral voice (Atkinson Hyperlegible Mono, bold) from chart cell to page score.

## Colors

A night field with pale text, and a handful of signal colours that each have one job.

### Primary
- **Signage Yellow** (`person`, #ffd447): a person, and the main action. Fills the person symbol, the Call button, the "To reach a person" tag and the wordmark tile. Also the focus ring, text selection, caret, and the "now" tick on the week strip. Text on yellow is **Signage Ink** (`person-ink`, #1c1600). Hover on a yellow button lightens to `person-hover` (#ffe07a).

### Secondary
- **Keypad Blue** (`menu`, #6ccbff): a scripted menu or phone tree. Used on the menu symbol and the menu zone of the front-door bar.
- **Spark Violet** (`ai`, #bda4ff): an AI assistant. Used on the AI symbol, the AI zone, and the "share handled by AI" rail and slider.

### Tertiary
- **Line Open Green** (`open`, #4fe08d): the line is open now. Status text and a filled dot.
- **Line Closed Red** (`closed`, #ff8073): the line is closed now. Status text and a hollow ring.

### Neutral
- **Ink 0** (#0a0f1e): the page field, and the inside of form fields.
- **Ink 1** (#111830): panels, top bar, footer.
- **Ink 2** (#18223f): hover rows, quiet buttons, tags, source keys, the highlighted source.
- **Ink 3** (#26335a): rail track, week strip track, field borders, current nav item, step numbers.
- **Line** (#222d4d): every 1px divider and panel border.
- **Bone** (#f2f4fb): main text, confirmed values, rail fill, pressed filter.
- **Bone 2** (#b3bcd6): secondary text, labels, notes.
- **Bone 3** (#8490b3): the quietest text, dashed "not confirmed" outlines, hatching, route legs.

### Named Rules

**The Yellow Means Person Rule.** Yellow marks a person or the one main action on the page, with Call first. A page gets one yellow button group. If yellow would sit on something that is neither a person, the main action, the focus ring nor the "now" tick, use bone instead.

**The Status Only Rule.** Green and red appear only on live open and closed line status. They never mean good or bad, success or failure, up or down. Scores, outcomes and resolved rates are drawn in bone.

**The Shape First Rule.** No meaning rests on colour alone. Each role has its own shape, closed status is a hollow ring while open is a filled dot, and outcome bars differ by fill pattern (solid, striped, outlined) rather than hue.

## Typography

**Display and Body Font:** Atkinson Hyperlegible Next (variable, 200 to 800), falling back to the system sans. Chosen for unmistakable letterforms. A phone number has to be dialled correctly.

**Numeral Font:** Atkinson Hyperlegible Mono (variable, 200 to 800), falling back to the system mono. Every figure that is data (scores, phone numbers, percentages, counts, source key numbers, axis ticks) is set in it.

Body text uses tabular numerals throughout. Headings balance their lines; paragraphs use pretty wrapping.

### Hierarchy
- **Display** (800, 2.5rem, 1.15, -0.02em): the company name on a company page. Drops to H1 size under 760px.
- **H1** (800, 2rem, 1.15, -0.02em): the page heading on the chart, report and method pages.
- **H2** (700, 1.4375rem, 1.15, -0.012em): section headings.
- **H3** (700, 1.1875rem, 1.15): sub-section and form group headings.
- **Lead** (400, 1.125rem, 1.5): the line under a heading, company names in chart rows (at 700), headline status.
- **Body** (400, 1rem, 1.5): running text. Prose is capped at 68ch (method page 72ch).
- **Small** (600 for labels, 400 for notes, 0.875rem): nav, buttons, field labels, status, most supporting text.
- **Micro** (0.78125rem): column heads, tags, hints, axis labels, source metadata. This is the smallest running text.
- **Numeral** (Mono 700, -0.01em): data figures at whatever size the context needs. Shipped sizes: 1.125rem in rows, 1.3125rem chart score, 1.4375rem line numbers, 1.75rem figure rows, 3rem outcome figure, 4rem Reach score (800, -0.04em), and the main phone number at `clamp(2.25rem, 1.2rem + 3.6vw, 3.25rem)` (800, -0.03em).
- **Sample label** (700, 0.6875rem, 0.07em, uppercase): the SAMPLE tag only.

### Named Rules

**The One Numeral Voice Rule.** A number that is data is always bold mono, at every size. Size changes with importance; the face and weight do not. Sample figures are the single exception: they drop to weight 600 and Bone 2 so they visibly step back from sourced ones.

## Layout

- **Container:** one centred wrap, 1180px max, 24px side padding (16px at 640px and under).
- **Spacing scale:** 4, 8, 12, 16, 24, 32, 48, 72px. Panels pad 24px. Sections on a company page are 48px apart; page ends get 72px.
- **Chart grid:** one fixed-layout table. Header, group labels and rows share one column grid: name 19%, Reach 13%, main phone line 23%, four symbol columns at 6.75% each, reports 18%. Rows are 1px-ruled, 10px by 12px cell padding. Eight rows fit above the fold at 1440 by 900.
- **Chart on small screens (900px and under):** each row becomes a 4-column card with the name and score on top, status full width, then the same four symbols in a strip with their labels underneath.
- **Company page:** hero splits into main column plus a 380px Reach card (single column at 1000px and under). Lists inside sections are ruled rows, not cards. A sticky sub-nav sits under the hero.
- **Report page:** form (680px max) plus a 360px sticky side column, stacking at 960px. **Method page:** 200px sticky contents list plus a 72ch body, stacking at 860px.
- **Touch targets:** buttons and fields are 44px tall (small button 36px, filter segment 38px, form chip 40px). Source keys are 18px chips with a 24px hit area.

## Elevation & Depth

Flat. There are no drop shadows anywhere. Layers are separated by tone: Ink 0 for the page, Ink 1 for panels and bars, Ink 2 for hover, Ink 3 for tracks and current items, with a 1px Line border where edges need to show.

The only `box-shadow` values are inset rings used to draw shapes: the hollow closed-status dot (`inset 0 0 0 2px`), the unknown-status dot (`inset 0 0 0 1.5px`), the "unresolved" outcome swatch, and the selected choice card (`inset 0 0 0 1px`).

The company page sub-nav is the one translucent surface: Ink 0 at 92% with a 12px backdrop blur, so content scrolls under it.

Motion is small and quick: 160ms colour and border transitions on `cubic-bezier(0.16, 1, 0.3, 1)`, and a 1px press on buttons. Reduced-motion users get no transitions.

## Shapes

- **Radii:** 7px for chips and tags, 12px for buttons and fields, 18px for panels. Role symbols are rounded squares (9px at 32px, 7px at 24px). Rails and bars are 4 to 5px. Status dots are the only full circles.
- **Solid, dashed, hatched.** This is the core form language:
  - *Solid* fill or line: a source confirms it.
  - *Dashed* outline or line (1px or 2px, Bone 3): no source confirms it. Used on the "not confirmed" symbol, dashed route legs, coverage notes and caveat callouts.
  - *Hatched* fill (135-degree stripes in Bone 3): no real measurement behind it. Used on the unconfirmed stretch of a rail and on all sample data.
- **Icons:** one authored set on a 24px grid. Interface icons are 1.9px strokes with round caps and joins. The three role symbols are solid fills so they still read at 15px.
- **Focus:** 2px yellow outline, 2px offset, on every interactive element.

## Components

### Role symbols
What answers first, as a small rounded-square tile. The tile background is the role colour mixed 18% into Ink 1; the icon is the full role colour.
- **Person:** solid head-and-shoulders figure, Signage Yellow.
- **Menu:** solid 3 by 3 keypad of dots, Keypad Blue.
- **AI assistant:** solid four-point spark, Spark Violet.
- **Not confirmed:** no fill, 1px dashed Bone 3 outline, a stroked question mark.
- **Yes / Partly / No:** tick on a Bone-tinted tile, dash on a Bone 2 tile, cross in an empty 1px Line outline. Used for the Reach checks and the "routes to a person" columns.
- Sizes: 32px with a 20px icon; small 24px with a 15px icon. Every symbol has a text label, visible or for screen readers. The key above the chart shows all four with their names.

### Route line
The signature of the company page: an ordered row of stops (you, what answers first, the person at the end). Each stop is a 32px symbol with a bold small label and an optional micro sub-label. Stops share the width equally. The leg into each stop is a 2px Bone 3 line drawn at symbol mid-height: **solid** when a source confirms that step, **dashed** when none does. An optional note sits underneath at micro size, capped at 52ch.

### Week strip
Opening hours drawn to scale. Seven rows (M to S), each a 7px track in Ink 3 that stands for 24 hours. Staffed time is filled in Bone 2, placed and sized by percentage of the day, so length equals time. Today's row is brighter (Bone letter and fill) and carries a 2px yellow "now" tick placed in the line's own timezone. A mono axis underneath reads 12a, 6a, 12p, 6p, 12a. Max width 340px, 3px between rows.

### Rail
The single component for every 0 to 100 measure: Reach score, issue shares, benchmarks, resolved rate, AI share. An 8px track in Ink 3 with 4px ends; the value fills from the left in Bone. A second stretch, starting where the fill ends, is **hatched** (135-degree Bone 3 stripes, 3px gap, 1.5px stripe) and shows points that no source could settle. The thin variant is 5px, used in chart rows and lists. The fill can take a role colour only when the measure is about that role (violet for AI share). Markers such as an industry average are 2px vertical ticks over the rail.

### Source keys
Small numbered chips after a fact: 18px tall, 5px radius, Ink 2 with Bone 2 bold mono numerals at 0.6875rem. Each links to the matching entry in the numbered source list at the foot of the page, which highlights in Ink 2 when targeted. The hit area extends 3px on every side.

### SAMPLE tag and sample fence
Synthetic data always wears this, and nothing else does. The tag is a small uppercase label with a 1px dashed Bone 3 border, 5px radius and a hatched background (135-degree stripes, 4px gap, 1px stripe at 22% Bone 3). It sits next to every figure, heading and report that is sample-derived. On the company page the whole sample reports body is fenced: dashed border, 18px radius, a wider faint hatch (11px gap, 9% Bone 3). Figures inside drop to weight 600 and Bone 2.

### Line status
A 9px dot plus bold small text. Open: filled green dot, green text. Closed: hollow red ring, red text. Hours not published: hollow Bone 3 ring, Bone 2 text at 600. When only published hours are known the dot is hidden. A micro detail line underneath gives the next change ("Opens 8 AM ET, in 7h 5m").

### Buttons
- **Call (primary):** yellow fill, Signage Ink text, 44px tall, 12px radius, bold 1rem, 18px icon, 8px gap. Hover lightens to #ffe07a. Press moves 1px down.
- **Quiet:** Ink 2 fill, 1px Ink 3 border, Bone text. Hover fills Ink 3.
- **Small:** 36px tall, 10px radius, small text.
- **Disabled:** 45% opacity, not-allowed cursor.

### Tags
Plain tag: Ink 2 fill, Bone 2 text, micro at 600, 7px radius, 3px by 9px padding. Sign tag: yellow fill with Signage Ink, weight 700, used for "To reach a person".

### Panels
Ink 1 fill, 1px Line border, 18px radius, 24px padding. Used for the chart, the call card, the Reach card and side cards. Lists inside panels and sections are divided by 1px rules, not nested panels.

### Inputs
- **Field:** 44px tall, Ink 0 fill, 1px Ink 3 border, 12px radius, 14px side padding. Hover border Bone 3. Focus is the 2px yellow outline at 1px offset. Placeholder in Bone 3. Selects carry a Bone 2 chevron on the right.
- **Filter segments** (chart): a pill group in Ink 1 with 3px padding and 14px radius; each segment is 38px tall with 11px radius. The pressed segment is Bone with Ink 0 text.
- **Form chips and choice cards** (report form): unselected in Ink 1 with a 1px Ink 3 border; selected chips invert to Bone with Ink 0 text, selected choice cards get a Bone border ring on Ink 2.

### Navigation
Top bar in Ink 1 with a bottom rule, 60px tall: wordmark (yellow tile with two dark pause bars, 800 weight, 1.25rem), three nav links, and a 260px company search on the right. Nav links are small, 600, Bone 2; hover fills Ink 2; the current page fills Ink 3 with Bone text. On phones the nav drops to its own row.

## Do's and Don'ts

### Do:
- **Do** show what answers first with the person, menu or AI symbol, and always pair it with a text label.
- **Do** use a dashed 1px Bone 3 outline for anything no source confirms, and a dashed leg on the route line for an unconfirmed step.
- **Do** put every 0 to 100 measure on the rail, and hatch the stretch that could not be confirmed instead of leaving it out.
- **Do** put a numbered source key after every sourced fact, linked to the source list on the same page.
- **Do** tag every sample-derived figure, heading and report with SAMPLE, and fence any block of sample data with the dashed, hatched treatment.
- **Do** set data figures in Atkinson Hyperlegible Mono at 700 or 800.
- **Do** draw time to scale. Hours belong on the week strip, where length equals time.
- **Do** separate layers with the four ink steps and 1px Line (#222d4d) rules.
- **Do** keep buttons and fields 44px tall with a 12px radius.

### Don't:
- **Don't** use green (#4fe08d) or red (#ff8073) for anything except live open and closed line status.
- **Don't** use yellow (#ffd447) as decoration or for a second action. It means a person or the main action.
- **Don't** tell roles or states apart by colour alone. Change the shape or the fill pattern.
- **Don't** use the SAMPLE tag's look for anything that is not synthetic data.
- **Don't** add drop shadows, gradients or glows. The only gradient in the system is hatching.
- **Don't** use star ratings, opinion cards or a single blended score that mixes facts with reports.
- **Don't** set a data figure in the sans face, or a sample figure at full Bone and weight 700.
- **Don't** add a light theme. The system is dark only (`color-scheme: dark`).
