#!/usr/bin/env node
// Makes the skeleton of a new module under modules/<id>/ and registers it in
// the core, so every module starts with the same layout (ADR-0012). See
// modules/README.md for what to put in it. EXPERIMENT.
//
//   pnpm new:module
//   pnpm new:module --id lunch-menu --name Lunsjmeny [--backend]

import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { stdin, stdout } from 'node:process'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const at = (...parts) => path.join(root, ...parts)

const { values: flags } = parseArgs({
  options: { id: { type: 'string' }, name: { type: 'string' }, backend: { type: 'boolean' }, 'no-backend': { type: 'boolean' } },
})

const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/
const idProblem = (id) =>
  !ID.test(id) ? 'Use lowercase letters, digits and hyphens, starting with a letter, such as lunch-menu.'
  : existsSync(at('modules', id)) ? `modules/${id} is already there.`
  : null

const rl = !flags.id || !flags.name || (flags.backend === undefined && flags['no-backend'] === undefined)
  ? createInterface({ input: stdin, output: stdout })
  : null
// Line by line, so answers piped in all at once aren't lost between questions.
const lines = rl?.[Symbol.asyncIterator]()

async function ask(question, check) {
  for (;;) {
    stdout.write(question)
    const { value, done } = await lines.next()
    if (done) {
      console.error('\nNo answer; nothing was made.')
      process.exit(1)
    }
    const answer = value.trim()
    const problem = check?.(answer)
    if (!problem) return answer
    console.log(`  ${problem}`)
  }
}

const id = flags.id ?? (await ask('ID, as in ILAG_MODULES (such as lunch-menu): ', idProblem))
const problem = idProblem(id)
if (problem) {
  console.error(problem)
  process.exit(1)
}
const name = flags.name ?? (await ask('Name, for people (such as Lunsjmeny): ', (a) => (a ? null : 'Give it a name.')))
const backend = flags.backend
  ? true
  : flags['no-backend']
    ? false
    : /^(y|yes|j|ja)$/i.test(await ask('A backend with its own data in the CMS? (y/N) '))
rl?.close()

const camel = id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase())
const pkg = `@ilag-module/${id}`
const dir = at('modules', id)

// The module's files.
const files = {
  'package.json': `${JSON.stringify(
    {
      name: pkg,
      version: '0.0.0',
      private: true,
      type: 'module',
      description: `EXPERIMENT: ${name}, a module on top of the core (ADR-0012).`,
      exports: {
        './manifest': './manifest.ts',
        ...(backend ? { './backend': './backend/index.ts' } : {}),
        './web': './web/index.ts',
        './integration': './web/integration.mjs',
      },
      dependencies: { '@ilag/contract': 'workspace:*' },
      peerDependencies: { astro: '^7.4.2', ...(backend ? { payload: '3.94.2' } : {}) },
      devDependencies: { astro: '^7.4.2', ...(backend ? { payload: '3.94.2' } : {}), vitest: '^5.0.5' },
    },
    null,
    2,
  )}\n`,

  'manifest.ts': `import type { ModuleManifest } from '@ilag/contract'

// ${name}. EXPERIMENT on top of ADR-0012; not a feature in the specification.
export const manifest: ModuleManifest = {
  id: '${id}',
  name: '${name}',
  contract: 1,
  // The paths of the module's pages, which answer 404 while it is off.
  routes: [],
  // The placements the module puts a panel in, such as frontCompact. See modules/README.md.
  panels: {},
}
`,

  'web/index.ts': `import { manifest } from '../manifest'

// What the frontend needs from the module: its manifest and the components
// for its panels, by placement, such as { frontCompact: CompactPanel }. The
// pages come in through the Astro integration in ./integration.mjs.
export default { manifest, panels: {} }
`,

  'web/integration.mjs': `// The module's Astro integration (ADR-0012, point 14): it adds the module's
// pages. Plain JavaScript, since astro.config.mjs loads it before Vite can
// compile TypeScript from a package.

/** @returns {import('astro').AstroIntegration} */
export default function ${camel}() {
  return {
    name: '${pkg}',
    hooks: {
      'astro:config:setup': () => {
        // Add pages with injectRoute, list their paths in the manifest's routes
        // and export them in package.json. See modules/README.md.
      },
    },
  }
}
`,

  ...(backend
    ? {
        'backend/index.ts': `import type { ModuleBackendOptions } from '@ilag/contract'
import type { Config, Payload, PayloadRequest, TypedUser } from 'payload'

import { manifest } from '../manifest'

// The module's backend (ADR-0012, point 7): a Payload plugin that adds its
// collections and endpoints. While the module is off (enabled is false), keep
// its collections in the config but hidden and closed, so their tables stay.
// Decide access from contract(req).visitor(). See modules/README.md.
const plugin =
  ({ enabled, contract }: ModuleBackendOptions<PayloadRequest>) =>
  (config: Config): Config => ({
    ...config,
    collections: [...(config.collections ?? [])],
  })

/** Test data for \`pnpm db:seed\`, created as the administrator the core hands over. */
const seed = async ({ payload, user }: { payload: Payload; user: TypedUser }) => {}

/** Removes the test data again. */
const unseed = async ({ payload, user }: { payload: Payload; user: TypedUser }) => {}

export default { manifest, plugin, seed, unseed }
`,
      }
    : {}),

  'lib/.gitkeep': '',

  'tests/manifest.test.ts': `import { CONTRACT_VERSION } from '@ilag/contract'
import { describe, expect, it } from 'vitest'

import { manifest } from '../manifest'
import web from '../web'

// Run with the frontend's tests. EXPERIMENT.

describe('The ${name} module', () => {
  it('is written for the core’s contract', () => {
    expect(manifest.contract).toBe(CONTRACT_VERSION)
  })

  it('has a component for each panel its manifest asks for', () => {
    expect(Object.keys(web.panels).sort()).toEqual(Object.keys(manifest.panels ?? {}).sort())
  })
})
`,

  'README.md': `# ${name}

EXPERIMENT for [ADR-0012](https://github.com/digdir/ilag/pull/110), on the module setup. It's not a feature in the
specification.

What the module does, and how to try it.

See [the guide for module makers](../README.md) for where a module can show up, what it can read from the core and
the rules it keeps to.
`,
}

mkdirSync(dir, { recursive: true })
for (const [file, content] of Object.entries(files)) {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
  writeFileSync(path.join(dir, file), content)
}

// Registers the module in the core.
const edit = (file, change) => {
  const before = readFileSync(at(file), 'utf8')
  const after = change(before)
  if (after === before) throw new Error(`Couldn't register the module in ${file}; add it by hand (see modules/README.md).`)
  writeFileSync(at(file), after)
}
const addToList = (source, listStart, item) =>
  source.replace(new RegExp(`(${listStart.replace(/[[\]]/g, '\\$&')})([^\\]]*)\\]`), (_, start, items) =>
    `${start}${items.trim() ? `${items.trim()}, ${item}` : item}]`,
  )
const addDependency = (file) =>
  edit(file, (source) => {
    const json = JSON.parse(source)
    json.dependencies = { [pkg]: 'workspace:*', ...json.dependencies }
    return `${JSON.stringify(json, null, 2)}\n`
  })

edit('src/web/src/modules.ts', (s) =>
  addToList(
    s.replace("import type { AstroComponentFactory }", `import ${camel} from '${pkg}/web'\nimport type { AstroComponentFactory }`),
    'const distribution: WebModule[] = [',
    camel,
  ),
)
edit('src/web/astro.config.mjs', (s) =>
  addToList(
    s.replace(
      '// Every module is in every build; ILAG_MODULES turns them on. EXPERIMENT.\n',
      `$&import ${camel} from '${pkg}/integration';\n`,
    ),
    'integrations: [',
    `${camel}()`,
  ),
)
addDependency('src/web/package.json')
if (backend) {
  edit('src/cms/src/modules.ts', (s) =>
    addToList(
      s.replace("import type { Config, Payload,", `import ${camel} from '${pkg}/backend'\nimport type { Config, Payload,`),
      'const distribution: ModuleBackend[] = [',
      camel,
    ),
  )
  addDependency('src/cms/package.json')
}
for (const file of ['src/cms/.env.example', 'src/web/.env.example'])
  edit(file, (s) => s.replace(/^ILAG_MODULES=(.*)$/m, (_, ids) => `ILAG_MODULES=${ids ? `${ids},${id}` : id}`))

console.log(`\nMade modules/${id}/ and registered it in the core.`)
execSync('pnpm install', { cwd: root, stdio: 'inherit' })

console.log(`
Next:
  1. Turn it on: add ${id} to ILAG_MODULES in src/cms/.env and src/web/.env.
  2. Build it: see modules/README.md for panels, pages${backend ? ', the backend' : ''} and the contract.
  3. Check it: pnpm check:modules && pnpm test${backend ? ' (and pnpm generate:types after adding collections)' : ''}.
  4. Open a draft pull request against test/modules-core.`)
