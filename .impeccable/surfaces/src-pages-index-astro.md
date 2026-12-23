---
version: 1
slug: "src-pages-index-astro"
primary_target: "src/pages/index.astro"
related_targets: ["src/pages/c/[slug].astro","src/pages/report.astro","src/pages/method.astro"]
---

# Surface brief: Onhold app (board, company page, report form, method)

- **Scope:** the whole first release: `/` (the chart of companies), `/c/<slug>/` (one company), `/report/` (add a report), `/method/` (how it works).
- **Mode:** Operate. Visitors arrive with one company in mind and a problem to fix.
- **Audience and job:** a consumer about to contact support, or choosing between brands. Job: learn within a minute how to reach a person, what answers first, and how requests like theirs usually end.
- **Proof on hand:** curated facts with sources per company, crawler confirmations, CFPB complaint aggregates, labeled sample reports.
- **Constraints:** static site on GitHub Pages under `/onhold/`; no client framework; every figure shows source or sample status; brief pins the look to "inspired by Flighty".
- **Decision process:** direction rolled by concept-seed and built unattended at the owner's instruction to run end to end; no pick round was held. A re-roll is available on request.

## Direction contract

**THESIS:** Onhold is a buyer's-guide ratings chart for customer support: rows of companies, columns of plain symbols, read across in seconds. It refuses the review-site default of star averages and opinion cards; facts lead and each one shows where it came from.

**OWN-WORLD:** The chart is set in Flighty's night-board language, the brief's pinned look: a deep ink-navy field, bone text, heavy unambiguous numerals in Atkinson Hyperlegible (chosen because a phone number must be dialed correctly), and airport-signage yellow for people and for the Call action. Three symbols carry the product: person (yellow disc), menu (blue keypad), AI (violet spark), told apart by shape first. Green and red appear only on live line status. Synthetic data wears a hatched SAMPLE tag everywhere.
- Raise, from the emission-line rail: state lives in form, not hue, and every 0 to 100 measure sits on one calibrated rail component.
- Raise, from the centre-rail reference setting: every fact carries a numbered key to its source.
- Raise, from labanotation: opening hours are drawn to scale on a week strip, length equal to time.
- Raise, from the Crouwel specimen: header, rows and key share one visible column grid.
- Raise, from the Emigre specimen: one numeral voice at every size, from chart cell to page score.
- Raise, from the vertical feed: on a phone, a company's first screen holds one answer: number, live status, Call.
- Translation: the buyer's-guide chart's white paper and red-black blobs become the pinned night field and the three role hues.

**STORY:** The visitor finds their company in the chart, sees whether its line is open right now and whether a person, a menu or an AI answers first, opens the page, and calls or chats by the documented route. They believe it because every fact is keyed to a source and sample figures say so. They can add their own report.

**FIRST VIEWPORT:** Top bar: wordmark left, three nav links, company search right. One heading line with a live count of phone lines open now. Industry tabs, a sort select and the symbol key on one row. Then the chart itself, at least eight company rows above the fold at 1440 by 900: name, Reach score with rail, live line status, phone front door, chat front door, agent in chat, callback, reports. Primary action: open a company row. On a phone the rows become stacked cards with the same symbol strip.

**FORM:** Buyer's-guide ratings chart, position 4 of 7 in the grounded list; seed:0b78d24b6a066553. Signature move: the front-door chart, which becomes a route line (you, what answers first, person) on the company page.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
