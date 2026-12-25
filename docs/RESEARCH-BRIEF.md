# Research brief: one company file

This is the checklist a person or an agent follows to write or refresh `data/companies/<slug>.json`.
The crawler (`pnpm collect`) fills `data/observed/`; this brief covers the facts a crawler cannot read
reliably. The file must validate against `CompanyFile` in `pipeline/schema.ts` (`pnpm validate`).

## Ground rules

1. **Only write what a page you opened says.** Open the page, read it, then record the fact with that
   page as its source. Memory, search-result snippets and third-party phone directories are leads, not sources.
2. **Unknown is a valid answer.** If no source settles a field, use `null` or `"unknown"`. A blank is
   better than a guess, and the site shows blanks honestly.
3. **Prefer the company's own pages** for channels, numbers, hours and policies. Use press releases,
   earnings calls or reputable news (Reuters, AP, WSJ, Bloomberg, The Verge, CNBC, trade press) for
   statements about AI and staffing. Use regulators for rules and complaint routes.
4. **Stay neutral.** Describe what exists. No adjectives about quality. Automation is described, not judged.
5. **US consumer support only**, in English. Skip business, wholesale and investor lines.
6. **Respect access controls.** If a page refuses automated access (bot wall, login wall, CAPTCHA,
   403 or 429), do not work around it. Use another openly accessible official page or a reputable report,
   and note the refused page so the reviewer knows what could not be read.
7. **Every item cites at least one source id** (`s1`, `s2`, ...) defined in the file's `sources` map,
   with the exact URL you opened and today's date as `checkedAt`.

## Reading pages

Start with the project's own reader. It fetches a page the way the collector does (honest user agent,
robots.txt obeyed, refusals respected) and prints the text so you can quote it:

```sh
pnpm read-page <url>                    # every text block on the page
pnpm read-page <url> 'refund|cancel'    # only blocks matching a pattern
pnpm read-page <url> --links 'chat'     # the page's links: label, then address
pnpm read-page <url> --browser          # render it first, when the page prints nothing
```

Several sites that refuse general-purpose fetch tools answer this reader. If it is refused too, or the page
prints nothing even with `--browser`, record what you can from other sources and leave the rest unknown.

## What to collect

### Identity
`slug`, `name`, `shortName`, `industry`, `domain`, `hq` (City, ST), and `seeds`: 2 to 5 URLs on the
company's own site that list contact options (contact page, help-center home, phone-number list).
These are what the crawler re-checks every week, so pick stable pages.

`coverageNote`: leave `null` unless the company's own support pages could not be read at all. Then write one
or two plain sentences saying so and what the file rests on instead. The page flags it, and Availability treats
a route you did not find as "not confirmed" instead of "not found".

`datasets.cfpbCompany`: the exact company name used in the CFPB complaint database (financial companies
only, e.g. `JPMORGAN CHASE & CO.`). Confirm it by opening
`https://www.consumerfinance.gov/data-research/consumer-complaints/search/api/v1/_suggest_company/?text=<name>&size=10` (the trailing slash before the query matters).
`datasets.dotCarrier`: the carrier name as printed in the DOT Air Travel Consumer Report (airlines only).

### Phone lines (`phones`)
The main customer service number first (`primary: true`), then up to four more lines a consumer would
plausibly need: fraud or lost card, baggage, refunds, accessibility (TTY or relay), Spanish, technical support.
For each: the number in E.164 (`+1...`) and as displayed, hours with timezone, and what it handles.

Numbers that differ by state or region: add every one as a line of its own, past the limit of four if needed, with the area in
its `label`. On the `primary` line also set `area` (`California`), which the page prints as "Serves". Do the same when
the main line is only for some plans (`Plans through work`). The page then opens the list of lines instead of offering a
direct call that would reach the wrong region. The page never prints `frontDoorNote`, so nothing a caller must know belongs only
there. If the company's own pages could not be read and only lines for single plans or regions are known, leave every line
`primary: false` and say so in `coverageNote`.

- `hours`: `always` only if the page says 24/7 or 24 hours a day, every day. If hours are given
  "local time", use `tz: "local"`. If the page gives no hours, `unknown`.
- `frontDoor`: `menu` if a source describes an automated phone system or menu, `ai` if a source describes a
  conversational or AI voice assistant answering calls, `person` only if a source says a person answers
  directly, otherwise `unknown`.
- `callback`: `true` only if a source says the company offers a call back or lets you schedule a call.
- `humanRoute`: only when the company documents it (for example "say 'representative'").
- `shortcut`: the same step as a descriptor of 40 characters or fewer, no commas (for example `Key 0`). The page
  shows this one. Leave it `null` when there is no documented step. `chat` has the same field.

### Chat and messaging (`chat`)
Is there a chat or in-app messaging channel? Does it have a product name? Where does it live (web, app,
SMS, iMessage, WhatsApp)? `url` is the company's own page where a visitor opens the chat, `null` when it is only in the
app or no page says it opens there. Does an automated assistant answer first (`frontDoor: "ai"`), and can it hand
off to a human agent (`humanHandoff`)? When are human agents available (`humanHours`)? Is sign-in required?
`vendor` only when a press release or vendor case study names the technology.

### Other channels (`channels`)
Text/SMS support, social support handles, email or web forms, community forums, call scheduling,
stores or branches, postal address for complaints, accessibility services. One entry each.

### Getting complex requests done (`tasks`)
Three to five entries that fit the industry, each with whether it can be completed online and the policy
facts that matter (deadline, fee, stated processing time). Write the facts twice: `note` in plain sentences, and
`specs` as rows of `label` and `value` for the page (`Deadline` / `60 days from first statement`). Rows are
descriptors: no sentences, commas or closing full stops, and nothing the `note` and its sources do not say. Typical sets:

- airline: refund, change, cancel, claim (baggage), complaint
- telecom: cancel (service), refund (billing credit or dispute), change (plan), complaint
- banking: dispute (card charge), close_account, refund (fee), complaint
- retail-tech: refund (return), cancel (order or subscription), dispute, complaint
- insurance: claim (file or track), cancel (policy), dispute (appeal a denied claim), complaint
- utilities: change (start, stop or move service), dispute (bill), claim (damage), complaint; list the outage and emergency line in `phones`
- travel: cancel (booking or trip), refund, change (booking), claim (damage or lost property), complaint

### Automation (`automation`)
`summary`: one or two neutral sentences on where automation sits in the support flow.
`statements`: 2 to 5 dated items on what the company has said or shipped about AI or automation in
customer support: assistant launches, published containment or usage figures, staffing changes tied to
AI, reversals. Paraphrase in 40 words or fewer. Each needs a source that reports the statement directly.

### Benchmarks (`benchmarks`)
Published third-party satisfaction scores, only if you opened a page showing the number: ACSI is the
usual one (https://theacsi.org). Record value, scale, year and industry average if given.

## Output

Write the JSON file, then run `pnpm validate`. Report anything you could not confirm and any place
where sources disagree, so the reviewer can decide.
