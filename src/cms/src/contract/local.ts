import { CONTRACT_VERSION, type CoreContract } from '@ilag/contract'
import type { PayloadRequest } from 'payload'

import { catalogContract } from './catalog'
import { locationsContract } from './locations'
import { visitorContract } from './visitor'

// The core's contract with modules through the Local API (ADR-0012, point 6),
// for integrated modules, put together from one file per area of the
// contract. Each reads as the request's user, never with overrideAccess, so
// the core's access functions decide what a module gets. The REST endpoints
// in ./endpoints.ts answer with this too, so both implementations give the
// same answers.
export const localContract = (req: PayloadRequest): CoreContract => ({
  version: CONTRACT_VERSION,
  ...visitorContract(req),
  ...locationsContract(req),
  ...catalogContract(req),
})
