/** Which pages the sitemap lists. pipeline/test/sitemap.test.ts fails when a page is in neither list, or no longer exists. */
export const LISTED = ['/', '/how/', '/ai-vs-human/', '/report/', '/help/', '/method/', '/why/', '/request/', '/privacy/'];

/** Nothing here for a search engine: a visitor's own reports, the delete form, the error page, and pages that are only photographed. */
export const LEFT_OUT = ['/404/', '/delete/', '/your-reports/', '/preview/[slug]/'];

/** The sitemap adds one address for each company by itself. */
export const PER_COMPANY = '/c/[slug]/';
