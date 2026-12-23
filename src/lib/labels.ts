/** Display names for the report vocabulary, shared by the ratings charts and the reviews table. */
import type { Report } from '../../pipeline/schema.ts';

export const REQUEST: Record<Report['request'], string> = {
  refund: 'Refund', change: 'Change', cancel: 'Cancellation', dispute: 'Dispute',
  billing: 'Billing', technical: 'Technical problem', other: 'Other',
};
export const CHANNEL: Record<Report['channel'], string> = {
  phone: 'Phone', chat: 'Chat', app: 'App', sms: 'Text', social: 'Social', email: 'Email', in_person: 'In person',
};
export const OUTCOME: Record<Report['outcome'], { kind: 'yes' | 'partial' | 'no'; label: string; short: string }> = {
  resolved: { kind: 'yes', label: 'Resolved', short: 'Resolved' },
  partial: { kind: 'partial', label: 'Partly resolved', short: 'Partly' },
  unresolved: { kind: 'no', label: 'Not resolved', short: 'Not resolved' },
};
export const OUTCOME_ORDER: Report['outcome'][] = ['resolved', 'partial', 'unresolved'];
