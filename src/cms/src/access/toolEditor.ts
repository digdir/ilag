import type { Payload, PayloadRequest, Where } from 'payload'

import { canEditSharedContent } from './isEditor'
import { isSignedIn } from './isSignedIn'
import { idOf } from '../utils/ids'

// The person responsible for a tool (`responsible` on Verktøy) may change it
// (VK-10), alongside the administrators and redaktører who maintain them all.

const responsibleFor = (user: PayloadRequest['user']): Where | false => {
  const personId = isSignedIn(user) && idOf(user?.person)
  return personId ? { responsible: { equals: personId } } : false
}

// The tools the user is responsible for, by name. `req` only to run in its
// transaction; the dashboard has a user but no request.
export const toolsResponsibleFor = async (payload: Payload, user: PayloadRequest['user'], req?: PayloadRequest) => {
  const where = responsibleFor(user)
  if (!where) return []
  const { docs } = await payload.find({ collection: 'verktoy', where, sort: 'name', pagination: false, depth: 0, req })
  return docs
}

// Whether the request's user is responsible for any tool, looked up once per
// request.
export const isToolEditor = (req: PayloadRequest): Promise<boolean> => {
  const cached = req.context.isToolEditor as Promise<boolean> | undefined
  if (cached) return cached
  const where = responsibleFor(req.user)
  const result = where
    ? req.payload.count({ collection: 'verktoy', where, req }).then(({ totalDocs }) => totalDocs > 0)
    : Promise.resolve(false)
  req.context.isToolEditor = result
  return result
}

// Everything for administrators and redaktører, the user's own tools for those
// responsible for one, and nothing for everyone else.
export const ownTools = (req: PayloadRequest): boolean | Where =>
  canEditSharedContent(req.user) || responsibleFor(req.user)
