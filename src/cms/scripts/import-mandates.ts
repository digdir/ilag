import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  importMandates,
  matchMandates,
  type ImportUnit,
  type MandateClient,
  type MandateFile,
} from './mandates/importMandates'

// Puts the unit mandates in a file into an ilag environment through its REST
// API, as drafts shown in ilag (ADR-0013). See scripts/mandates/README.md.
//
//   ILAG_API_KEY=… pnpm import-mandates --url https://ilag.example.no [--apply] [--hidden] [--file …]
//
// Without --apply it only shows what it would do.

const args = process.argv.slice(2)
const flag = (name: string) => args.includes(`--${name}`)
const option = (name: string) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : undefined
}

const here = dirname(fileURLToPath(import.meta.url))
// The CMS's address, without the admin panel's /admin or /api, which a
// copied address may have.
const base = (option('url') ?? process.env.ILAG_URL)?.replace(/\/+$/, '').replace(/\/(admin|api)$/, '')
// pnpm runs the script in src/cms; a path is from where the command was given.
const file = resolve(process.env.INIT_CWD ?? process.cwd(), option('file') ?? resolve(here, 'mandates/mandater-0.5.json'))
const apply = flag('apply')
const publishDraft = !flag('hidden')

// An administrator's API key (Brukere → the user → «Enable API Key»), or the
// value of the `payload-token` cookie from a browser where an administrator is
// logged in. Only administrators may work on unit mandates (ADR-0007).
const auth = process.env.ILAG_API_KEY
  ? `brukere API-Key ${process.env.ILAG_API_KEY}`
  : process.env.ILAG_TOKEN
    ? `JWT ${process.env.ILAG_TOKEN}`
    : null

if (!base || !auth) {
  if (!base) console.error('No address: give the CMS with --url, such as --url https://ilag.example.no.')
  if (!auth)
    console.error(
      'No login: set ILAG_API_KEY to an administrator\'s API key, or ILAG_TOKEN to the payload-token cookie of an administrator logged in in a browser.',
    )
  console.error('\nUsage: ILAG_API_KEY=<key> pnpm import-mandates --url <ilag CMS URL> [--apply] [--hidden] [--file <path>]')
  process.exit(1)
}

const api = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const res = await fetch(`${base}/api${path}`, {
    ...init,
    headers: { Authorization: auth, 'Content-Type': 'application/json', ...init.headers },
  })
  if (res.status === 401 || res.status === 403)
    throw new Error(`${init.method ?? 'GET'} ${path}: ${res.status}. Is the key or token an administrator's, and still valid?`)
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path}: ${res.status} ${await res.text()}`)
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw new Error(`${base}/api${path} didn't answer with JSON. Is ${base} the CMS's address?`)
  return (await res.json()) as T
}

const query = (params: Record<string, string | number>) => new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString()

type Docs<T> = { docs: T[] }

const client: MandateClient = {
  async findMandate(unitId) {
    const { docs } = await api<Docs<{ id: number }>>(
      `/mandater?${query({ 'where[unit][equals]': unitId, depth: 0, limit: 1, draft: 'true' })}`,
    )
    if (!docs[0]) return null
    const { docs: versions } = await api<Docs<{ version: Record<string, unknown> }>>(
      `/mandater/versions?${query({ 'where[parent][equals]': docs[0].id, 'where[latest][equals]': 'true', depth: 0, limit: 1 })}`,
    )
    return { id: docs[0].id, latest: versions[0]?.version ?? {} }
  },
  async createDraft(unitId, data) {
    await api(`/mandater?draft=true`, { method: 'POST', body: JSON.stringify({ unit: unitId, ...data }) })
  },
  async saveDraft(mandateId, data) {
    await api(`/mandater/${mandateId}?draft=true`, { method: 'PATCH', body: JSON.stringify(data) })
  },
}

// A failed request says what went wrong; the stack trace adds nothing.
try {
  const mandates = JSON.parse(readFileSync(file, 'utf-8')) as MandateFile

  type ApiUnit = { id: number; externalUnitId: string; name: string; level: ImportUnit['level']; parent?: { name: string } | number | null }
  const { docs: apiUnits } = await api<Docs<ApiUnit>>(
    `/enheter?${query({
      'where[active][equals]': 'true',
      limit: 0,
      depth: 1,
      'select[name]': 'true',
      'select[level]': 'true',
      'select[externalUnitId]': 'true',
      'select[parent]': 'true',
      'populate[enheter][name]': 'true',
    })}`,
  )
  const units: ImportUnit[] = apiUnits.map((u) => ({
    id: u.id,
    externalUnitId: u.externalUnitId,
    name: u.name,
    level: u.level,
    parentName: typeof u.parent === 'object' && u.parent ? u.parent.name : null,
  }))

  const report = matchMandates(mandates, units)
  const unitLabel = (u: ImportUnit) => `${u.name} (${u.externalUnitId})`

  console.log(`${mandates.source}\n${base}\n`)
  console.log(`Matched ${report.matched.length} of ${mandates.mandates.length} mandates to ${report.matched.flatMap((m) => m.units).length} units:`)
  for (const { mandate, units: found } of report.matched) console.log(`  ${mandate.title} → ${found.map(unitLabel).join(', ')}`)
  if (report.unmatched.length) {
    console.log(`\nNo unit with the same name (add "units": ["<SapKode>"] to the mandate in the file to choose one):`)
    for (const m of report.unmatched) console.log(`  ${m.title}`)
  }
  if (report.conflicts.length) {
    console.log(`\nMore than one mandate for the same unit; none of them is imported:`)
    for (const { unit, titles } of report.conflicts) console.log(`  ${unitLabel(unit)}: ${titles.join(', ')}`)
  }
  if (report.withoutMandate.length) {
    console.log(`\nActive units without a mandate in the file:`)
    for (const u of report.withoutMandate) console.log(`  ${unitLabel(u)}`)
  }

  const outcomes = await importMandates(report.matched, client, { publishDraft, dryRun: !apply })
  const count = (action: string) => outcomes.filter((o) => o.action === action).length
  console.log(
    `\n${apply ? 'Saved' : 'Would save'} as drafts${publishDraft ? ', shown in ilag' : ', hidden'}: ` +
      `new mandate: ${count('created')}, new draft on an existing mandate: ${count('new draft')}, unchanged: ${count('unchanged')}.`,
  )
  if (!apply) console.log('Nothing was saved. Run again with --apply to save.')
} catch (err) {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
}
