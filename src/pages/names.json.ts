/** The companies by name. The intake Worker reads it to tell which company a told story is about, so a new company needs no Worker deploy. */
import type { APIRoute } from 'astro';
import { companies } from '../lib/data.ts';

export const GET: APIRoute = () =>
  new Response(JSON.stringify(companies().map(({ facts: { slug, name, shortName } }) => ({ slug, name, shortName }))), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
