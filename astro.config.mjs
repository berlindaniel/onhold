import { defineConfig } from 'astro/config';

// GitHub Pages project site: https://berlindaniel.github.io/onhold/
// Override with SITE_URL / BASE_PATH when a custom domain is attached.
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://berlindaniel.github.io',
  base: process.env.BASE_PATH ?? '/onhold',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  // Keep source whitespace: compression drops the space between text and a link on the next line.
  compressHTML: false,
});
