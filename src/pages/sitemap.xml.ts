/** Every page a search engine should know. public/robots.txt points here. */
import type { APIRoute } from 'astro';
import { companies, formatDate, href } from '../lib/data.ts';

const PAGES = ['/', '/how/', '/ai-vs-human/', '/report/', '/help/', '/method/', '/why/', '/request/', '/privacy/'];

export const GET: APIRoute = ({ site }) => {
  const url = (path: string, checked?: string) => `<url><loc>${new URL(href(path), site).href}</loc>${checked ? `<lastmod>${formatDate(checked)}</lastmod>` : ''}</url>`;
  const urls = [...PAGES.map((path) => url(path)), ...companies().map(({ facts }) => url(`/c/${facts.slug}/`, facts.checkedAt))];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, {
    headers: { 'content-type': 'application/xml; charset=utf-8' },
  });
};
