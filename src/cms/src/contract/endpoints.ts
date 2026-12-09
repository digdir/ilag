import { CONTRACT_VERSION } from '@ilag/contract'
import type { Endpoint } from 'payload'

import { localContract } from './local'

// The contract over REST (ADR-0012, point 6), under /api/contract/v1. Each
// endpoint answers with the Local API implementation as the request's user,
// so the two give the same answers.

const base = `/contract/v${CONTRACT_VERSION}`

export const contractEndpoints: Endpoint[] = [
  {
    path: `${base}/visitor`,
    method: 'get',
    handler: async (req) => Response.json(await localContract(req).visitor()),
  },
  {
    path: `${base}/locations`,
    method: 'get',
    handler: async (req) => Response.json({ docs: await localContract(req).locations() }),
  },
  {
    path: `${base}/locations/:code`,
    method: 'get',
    handler: async (req) => {
      const location = await localContract(req).location(String(req.routeParams?.code ?? ''))
      return location ? Response.json(location) : Response.json({ error: 'Not found' }, { status: 404 })
    },
  },
]
