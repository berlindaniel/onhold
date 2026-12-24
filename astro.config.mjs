import { defineConfig } from 'astro/config';

// Hosted by Cloudflare: wrangler.jsonc.
export default defineConfig({
  site: 'https://onhold.fyi',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  // Keep source whitespace: compression drops the space between text and a link on the next line.
  compressHTML: false,
});
