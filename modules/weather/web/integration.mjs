// The weather module's Astro integration (ADR-0012, point 14): it adds the
// module's pages. Plain JavaScript, since astro.config.mjs loads it before
// Vite can compile TypeScript from a package.

/** @returns {import('astro').AstroIntegration} */
export default function weather() {
  return {
    name: '@ilag-module/weather',
    hooks: {
      'astro:config:setup': ({ injectRoute }) => {
        injectRoute({ pattern: '/vaer', entrypoint: '@ilag-module/weather/pages/vaer.astro' })
      },
    },
  }
}
