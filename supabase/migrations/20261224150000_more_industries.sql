/*
 * Insurance, utilities and travel.
 *
 * Apply before merging the first company of a new industry: the daily snapshot adds companies, and fails on an
 * industry this check does not list. Existing rows are not touched.
 */
alter table public.companies drop constraint companies_industry_check;
alter table public.companies add constraint companies_industry_check
  check (industry in ('airline', 'telecom', 'banking', 'retail-tech', 'insurance', 'utilities', 'travel'));
