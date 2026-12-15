import type { Endpoint, PayloadRequest } from 'payload'

import { isAdmin } from '../access/isAdmin'
import { isPartKey } from './parts'
import { clearTestData, seedTestData, type Log } from './seed'

// Only a test environment turns this on (TEST_DATA=on in its overlay), never
// production.
export const testDataEnabled = () => process.env.TEST_DATA === 'on'

// One run at a time; the CMS runs as a single pod.
let running = false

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

const run = (action: (req: PayloadRequest, parts: string[], log: Log) => Promise<unknown>) => async (req: PayloadRequest) => {
  const refused = guard(req)
  if (refused) return refused
  const parts = await readParts(req)
  if (!parts) return problem(400, 'Choose which parts of the test data to change')
  if (running) return problem(409, 'The test data is already being changed')
  running = true
  const lines: string[] = []
  try {
    await action(req, parts, (line) => lines.push(line))
    return Response.json({ log: lines })
  } catch (error) {
    req.payload.logger.error({ err: error, msg: 'Changing the test data failed' })
    lines.push(error instanceof Error ? error.message : String(error))
    return Response.json({ log: lines, failed: true }, { status: 500 })
  } finally {
    running = false
  }
}

// POST /api/testdata/seed and /api/testdata/clear add and remove the parts
// of the test data chosen (parts.ts), answering with what they did. Used by
// the Testdata page.
export const testDataEndpoints: Endpoint[] = [
  {
    path: '/testdata/seed',
    method: 'post',
    handler: run(async (req, parts, log) => {
      const created = await seedTestData(req.payload, req.user!.id, log, parts)
      const summary = Object.entries(created).map(([collection, n]) => `${n} ${collection}`)
      log(summary.length ? `Created ${summary.join(', ')}.` : 'Nothing else to create; the test data is already there.')
    }),
  },
  {
    path: '/testdata/clear',
    method: 'post',
    handler: run((req, parts, log) => clearTestData(req.payload, log, parts)),
  },
]
