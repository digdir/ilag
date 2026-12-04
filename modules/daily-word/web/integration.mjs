// The Astro integration of «Dagens ord» (ADR-0012, point 14): it adds the
// endpoint the front page card posts guesses to. Plain JavaScript, since
// astro.config.mjs loads it before Vite can compile TypeScript from a package.

/** @returns {import('astro').AstroIntegration} */
export default function dailyWord() {
  return {
    name: '@ilag-module/daily-word',
    hooks: {
      'astro:config:setup': ({ injectRoute }) => {
        injectRoute({ pattern: '/dagens-ord/gjett', entrypoint: '@ilag-module/daily-word/pages/gjett.ts' })
      },
    },
  }
}
