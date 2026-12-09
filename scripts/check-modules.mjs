#!/usr/bin/env node
// Checks that modules keep to the boundaries in ADR-0012 (point 6), which the
// database can't enforce for an integrated module:
// - a module imports no code from the core, only @ilag/contract and @ilag/ui,
//   and no relative path out of its own folder
// - a module has no relationship, upload or join field to a core collection
// - a module never reads or writes with overrideAccess: true
// Tests may use the core's test setup. EXPERIMENT for ADR-0012.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const modulesDir = path.join(root, 'modules')

// What a module must never import: the core's apps and their aliases.
const FORBIDDEN_IMPORTS = [/^cms(\/|$)/, /^web(\/|$)/, /^@ilag\/shared(\/|$)/, /^@\//, /^@payload-config$/]

// The core's collection slugs, read from its collection configs.
const coreSlugs = new Set(
  readdirSync(path.join(root, 'src/cms/src/collections'))
    .filter((f) => f.endsWith('.ts'))
    .flatMap((f) => [...readFileSync(path.join(root, 'src/cms/src/collections', f), 'utf8').matchAll(/^\s+slug: '([^']+)'/gm)].map((m) => m[1])),
)

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    if (name === 'node_modules') return []
    const full = path.join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })

const problems = []
for (const module of existsSync(modulesDir) ? readdirSync(modulesDir) : []) {
  const moduleDir = path.join(modulesDir, module)
  if (!statSync(moduleDir).isDirectory()) continue
  for (const file of walk(moduleDir).filter((f) => /\.(ts|mts|mjs|js|astro)$/.test(f))) {
    const rel = path.relative(root, file)
    const isTest = path.relative(moduleDir, file).startsWith(`tests${path.sep}`)
    const source = readFileSync(file, 'utf8')
    const specifiers = [...source.matchAll(/(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s+['"]([^'"]+)['"]/gm)].map(
      (m) => m[1] ?? m[2] ?? m[3],
    )
    for (const spec of specifiers) {
      if (!isTest && FORBIDDEN_IMPORTS.some((re) => re.test(spec)))
        problems.push(`${rel}: imports the core's code (${spec}); use @ilag/contract`)
      if (!isTest && spec.startsWith('.') && !path.resolve(path.dirname(file), spec).startsWith(moduleDir + path.sep))
        problems.push(`${rel}: imports outside its module (${spec})`)
    }
    for (const [, slug] of source.matchAll(/relationTo:\s*['"]([^'"]+)['"]/g))
      if (coreSlugs.has(slug)) problems.push(`${rel}: has a field to the core's collection ${slug}; refer to it by its stable ID`)
    for (const [, slug] of source.matchAll(/collection:\s*['"]([^'"]+)['"]/g))
      if (!isTest && coreSlugs.has(slug)) problems.push(`${rel}: reads the core's collection ${slug} directly; use @ilag/contract`)
    if (!isTest && /overrideAccess:\s*true/.test(source)) problems.push(`${rel}: uses overrideAccess: true; read and write as the visitor`)
  }
}

if (problems.length) {
  console.error(`Modules break the boundaries in ADR-0012:\n${problems.map((p) => `  ${p}`).join('\n')}`)
  process.exit(1)
}
console.log('Modules keep to the boundaries in ADR-0012.')
