// @ts-check
import { defineConfig } from 'astro/config';

import node from '@astrojs/node';
import { fileURLToPath } from 'node:url';

// The modules in the distribution add their pages (ADR-0012, point 14).
// Every module is in every build; ILAG_MODULES turns them on. EXPERIMENT.
import dailyWord from '@ilag-module/daily-word/integration';
import weather from '@ilag-module/weather/integration';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: node({
    mode: 'standalone',
  }),
  integrations: [weather(), dailyWord()],
  vite: {
    resolve: {
      alias: {
        // Stands in for the package of shared layout and components that
        // ADR-0012 (point 17) proposes, so module pages use the core's layout
        // without importing the core's code.
        '@ilag/ui': fileURLToPath(new URL('./src/layouts', import.meta.url)),
      },
    },
  },
  server: {
    port: 4321,
    // Listen on every interface. By default Astro binds localhost, which can
    // resolve to ::1 only, and `agentctl port-forward` connects to 127.0.0.1.
    host: true,
  },
});
