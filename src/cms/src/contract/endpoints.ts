import { CONTRACT_VERSION, isCatalogKind } from '@ilag/contract'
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
  {
    path: `${base}/catalog/:kind`,
    method: 'get',
    handler: async (req) => {
      const kind = String(req.routeParams?.kind ?? '')
      if (!isCatalogKind(kind)) return Response.json({ error: 'Not found' }, { status: 404 })
      return Response.json({ docs: await localContract(req).catalog(kind) })
    },
  },
  {
    path: `${base}/catalog/:kind/:id`,
    method: 'get',
    handler: async (req) => {
      const kind = String(req.routeParams?.kind ?? '')
      if (!isCatalogKind(kind)) return Response.json({ error: 'Not found' }, { status: 404 })
      const item = await localContract(req).catalogItem(kind, String(req.routeParams?.id ?? ''))
      return item ? Response.json(item) : Response.json({ error: 'Not found' }, { status: 404 })
    },
  },
]
