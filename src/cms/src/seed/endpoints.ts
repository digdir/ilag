import type { Endpoint, Payload, PayloadRequest } from 'payload'

import { isAdmin } from '../access/isAdmin'
import { isPartKey } from './parts'
import { clearTestData, seedTestData, type Log } from './seed'

// Only a test environment turns this on (TEST_DATA=on in its overlay), never
// production.
export const testDataEnabled = () => process.env.TEST_DATA === 'on'

// The latest run, kept in memory: the CMS runs as a single pod.
export interface TestDataRun {
  action: 'seed' | 'clear'
  parts: string[]
  status: 'running' | 'done' | 'failed'
  log: string[]
}
let latest: TestDataRun | undefined
let finished: Promise<void> = Promise.resolve()

// For the tests: waits until the latest run has finished.
export const testDataRunFinished = () => finished

const problem = (status: number, message: string) => Response.json({ message }, { status })

const guard = (req: PayloadRequest) => {
  if (!testDataEnabled()) return problem(404, 'Not found')
  if (!req.user) return problem(401, 'Not logged in')
  if (!isAdmin(req.user)) return problem(403, 'Only administrators may change the test data')
}

// The parts chosen, from a body like { "parts": ["team", "forside"] }.
const readParts = async (req: PayloadRequest) => {
  const body = (await req.json?.().catch(() => undefined)) as { parts?: unknown } | undefined
  const parts = body?.parts
  return Array.isArray(parts) && parts.length && parts.every(isPartKey) ? parts : undefined
}

type Action = (payload: Payload, user: number, parts: string[], log: Log) => Promise<unknown>

// Starts the run and answers at once: in tt02 the gateway in front of the CMS
// gives up on a request after 15 seconds, sooner than a run may take.
const start = (action: TestDataRun['action'], work: Action) => async (req: PayloadRequest) => {
  const refused = guard(req)
  if (refused) return refused
  const parts = await readParts(req)
  if (!parts) return problem(400, 'Choose which parts of the test data to change')
  if (latest?.status === 'running') return problem(409, 'The test data is already being changed')
  const run: TestDataRun = { action, parts, status: 'running', log: [] }
  latest = run
  finished = work(req.payload, req.user!.id as number, parts, (line) => run.log.push(line)).then(
    () => {
      run.status = 'done'
    },
    (error: unknown) => {
      req.payload.logger.error({ err: error, msg: 'Changing the test data failed' })
      run.log.push(error instanceof Error ? error.message : String(error))
      run.status = 'failed'
    },
  )
  return Response.json({ run }, { status: 202 })
}

// POST /api/testdata/seed and /api/testdata/clear start adding or removing
// the parts of the test data chosen (parts.ts); GET /api/testdata/status
// tells how the latest run is going and what it did. Used by the Testdata
// page.
export const testDataEndpoints: Endpoint[] = [
  {
    path: '/testdata/seed',
    method: 'post',
    handler: start('seed', async (payload, user, parts, log) => {
      const created = await seedTestData(payload, user, log, parts)
      const summary = Object.entries(created).map(([collection, n]) => `${n} ${collection}`)
      log(summary.length ? `Created ${summary.join(', ')}.` : 'Nothing else to create; the test data is already there.')
    }),
  },
  {
    path: '/testdata/clear',
    method: 'post',
    handler: start('clear', (payload, _user, parts, log) => clearTestData(payload, log, parts)),
  },
  {
    path: '/testdata/status',
    method: 'get',
    handler: (req) => guard(req) ?? Response.json({ run: latest ?? null }),
  },
]
