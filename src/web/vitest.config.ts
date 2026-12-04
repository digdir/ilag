/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config'

// getViteConfig gives the tests the same resolution as the app, so .astro
// components can be imported and rendered directly.
export default getViteConfig({
  test: {
    environment: 'node',
    // Modules' frontend tests run here too (ADR-0012). EXPERIMENT.
    include: ['tests/**/*.test.ts', '../../modules/*/tests/**/*.test.ts'],
  },
})
