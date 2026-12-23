/**
 * Email domains used by each company's own staff. A report sent from one is flagged for review.
 * Leave out domains given to customers, such as comcast.net, att.net, verizon.net and icloud.com.
 */
export const STAFF_DOMAINS: Record<string, string[]> = {
  amazon: ['amazon.com'],
  american: ['aa.com'],
  apple: ['apple.com'],
  att: ['att.com'],
  'bank-of-america': ['bofa.com', 'bankofamerica.com'],
  'capital-one': ['capitalone.com'],
  chase: ['chase.com', 'jpmorgan.com', 'jpmchase.com', 'jpmorganchase.com'],
  delta: ['delta.com'],
  paypal: ['paypal.com'],
  southwest: ['wnco.com', 'southwest.com'],
  't-mobile': ['t-mobile.com'],
  united: ['united.com'],
  verizon: ['verizon.com'],
  xfinity: ['comcast.com', 'xfinity.com'],
};
