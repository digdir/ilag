// @ts-check
import { defineConfig } from 'astro/config';

import node from '@astrojs/node';
import { existsSync } from 'node:fs';

// @ilag/shared reads CMS_URL from process.env at runtime; in dev it comes from .env.
const envFile = new URL('.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

// https://astro.build/config
export default defineConfig({
  output: 'server',
  // The team type pages were below the teams until they got their own overview.
  redirects: {
    '/organisering/team/typer/[id]': '/organisering/teamtyper/[id]',
  },
  // Which links to preload is decided in src/lib/preload.ts, also on pages with
  // ClientRouter, which otherwise preloads them all.
  prefetch: { prefetchAll: false },
  adapter: node({
    mode: 'standalone',
  }),
  server: {
    port: 4321,
    // Listen on every interface. By default Astro binds localhost, which can
    // resolve to ::1 only, and `agentctl port-forward` connects to 127.0.0.1.
    host: true,
  },
});
