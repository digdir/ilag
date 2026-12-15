import type { Endpoint, PayloadRequest } from 'payload'

import { isAdmin } from '../access/isAdmin'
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

const run = (action: (req: PayloadRequest, log: Log) => Promise<unknown>) => async (req: PayloadRequest) => {
  const refused = guard(req)
  if (refused) return refused
  if (running) return problem(409, 'The test data is already being changed')
  running = true
  const lines: string[] = []
  try {
    await action(req, (line) => lines.push(line))
    return Response.json({ log: lines })
  } catch (error) {
    req.payload.logger.error({ err: error, msg: 'Changing the test data failed' })
    lines.push(error instanceof Error ? error.message : String(error))
    return Response.json({ log: lines, failed: true }, { status: 500 })
  } finally {
    running = false
  }
}

// POST /api/testdata/seed and /api/testdata/clear add and remove the test
// data, answering with what they did. Used by the Testdata widget.
export const testDataEndpoints: Endpoint[] = [
  {
    path: '/testdata/seed',
    method: 'post',
    handler: run(async (req, log) => {
      const created = await seedTestData(req.payload, req.user!.id, log)
      const summary = Object.entries(created).map(([collection, n]) => `${n} ${collection}`)
      log(summary.length ? `Created ${summary.join(', ')}.` : 'Nothing else to create; the test data is already there.')
    }),
  },
  {
    path: '/testdata/clear',
    method: 'post',
    handler: run((req, log) => clearTestData(req.payload, log)),
  },
]
