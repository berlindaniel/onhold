/**
 * Look for signs of fake reporting in a report sent as a GitHub issue. Used by .github/workflows/reports.yml.
 *
 *   ISSUE_NUMBER=12 GH_TOKEN=... GITHUB_REPOSITORY=owner/repo node pipeline/check-issue.ts
 *   ... node pipeline/check-issue.ts --publish   fail when the report must not be published yet
 *
 * Reads issues only. Results go to the log and the run summary, not into a public comment.
 */
import { appendFileSync } from 'node:fs';
import type { ReportsFile } from './schema.ts';
import { companySlugs, parseArgs, paths, readJsonIfExists } from './lib/io.ts';
import { issueFlags, type IssueReport } from './lib/issue-flags.ts';
import { parseIssue } from './lib/report-issue.ts';

const { GH_TOKEN, GITHUB_REPOSITORY = '', ISSUE_NUMBER, ISSUE_BODY } = process.env;
const [owner, name] = GITHUB_REPOSITORY.split('/');
if (!GH_TOKEN || !name || !ISSUE_NUMBER) throw new Error('GH_TOKEN, GITHUB_REPOSITORY and ISSUE_NUMBER are required');

interface Issue {
  number: number; title: string; body: string; url: string; createdAt: string; lastEditedAt: string | null;
  author: { login: string; createdAt?: string } | null; labels: { nodes: { name: string }[] };
}
interface Page { repository: { issues: { nodes: Issue[]; pageInfo: { hasNextPage: boolean; endCursor: string } } } }

async function graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { authorization: `Bearer ${GH_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(20_000),
    });
    const result = response.ok ? await response.json() : null;
    if (result?.data && !result.errors) return result.data as T;
    if (attempt === 3) throw new Error(`GitHub answered ${response.status}: ${JSON.stringify(result?.errors ?? null)}`);
    await new Promise((done) => setTimeout(done, attempt * 2000));
  }
}

const FIELDS = 'number title body url createdAt lastEditedAt author { login ... on User { createdAt } } labels(first: 20) { nodes { name } }';
const { repository } = await graphql<{ repository: { issue: Issue } }>(
  `query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { issue(number: $number) { ${FIELDS} } } }`,
  { owner, name, number: Number(ISSUE_NUMBER) },
);
const issue = repository.issue;

/** Newest first, back to 90 days before this one: older reports do not count for any flag. */
const oldest = new Date(Date.parse(issue.createdAt) - 91 * 86_400_000).toISOString();
const all: Issue[] = [];
for (let after: string | null = null, more = true; more;) {
  const page: Page = await graphql<Page>(
    `query($owner: String!, $name: String!, $after: String) { repository(owner: $owner, name: $name) {
      issues(first: 100, after: $after, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { ${FIELDS} } pageInfo { hasNextPage endCursor } } } }`,
    { owner, name, after },
  );
  const { nodes, pageInfo } = page.repository.issues;
  all.push(...nodes.filter((i) => i.createdAt >= oldest));
  more = pageInfo.hasNextPage && nodes.at(-1)!.createdAt >= oldest;
  after = pageInfo.endCursor;
}

const published = new Set(companySlugs().flatMap((slug) => readJsonIfExists<ReportsFile>(paths.reports(slug))?.reports.map((r) => r.id) ?? []));
function read(i: Issue, body = i.body): IssueReport | null {
  const parsed = parseIssue({ number: i.number, url: i.url, receivedOn: i.createdAt.slice(0, 10), body });
  if (parsed.problems) return null;
  return { number: i.number, author: i.author?.login ?? `deleted-${i.number}`, slug: parsed.slug, report: parsed.report, published: published.has(parsed.report.id) };
}

// The text that is about to be published is the one in the event, so that is the one to check.
const own = read(issue, ISSUE_BODY ?? issue.body);
if (!own) throw new Error('Report could not be read');
const others = all.filter((i) => i.number !== issue.number && i.title.startsWith('Report:')).map((i) => read(i)).filter((r) => r !== null);
const { stop, look } = issueFlags(own, others, { authorCreatedAt: issue.author?.createdAt ?? null, lastEditedAt: issue.lastEditedAt, now: new Date().toISOString() });

const publishing = parseArgs().flags.has('publish');
const checked = issue.labels.nodes.some((l) => l.name === 'report:checked');
const lines = [`Compared with ${others.length} other reports.`, ...stop.map((f) => `- stop: ${f}`), ...look.map((f) => `- closer look: ${f}`)];
if (!stop.length && !look.length) lines.push('No flags.');
if (publishing && !stop.length && look.length && !checked) lines.push('', 'Not published. After a closer look, add the label "report:checked", then "report:approved" again.');
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Report #${issue.number}\n\n${lines.join('\n')}\n`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `flagged=${stop.length + look.length > 0}\n`);
if (publishing && (stop.length || (look.length && !checked))) process.exit(1);
