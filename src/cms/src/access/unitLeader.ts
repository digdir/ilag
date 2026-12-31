import type { Payload, PayloadRequest } from 'payload'

import { isSignedIn } from './isSignedIn'
import { idOf } from '../utils/ids'

// The unit leader (`leader` on Enheter) edits and approves the mandate of
// their own unit (LO-03), not of the units below it, which have their own
// leaders.

// The units the user is registered as leader of, by name. `req` only to run in
// its transaction; the dashboard has a user but no request.
export const unitsLedBy = async (payload: Payload, user: PayloadRequest['user'], req?: PayloadRequest) => {
  const personId = isSignedIn(user) && idOf(user?.person)
  if (!personId) return []
  const { docs } = await payload.find({
    collection: 'enheter',
    where: { leader: { equals: personId } },
    sort: 'name',
    pagination: false,
    depth: 0,
    req,
  })
  return docs
}

// The IDs of those units for the request's user, looked up once per request:
// the access functions of one request often ask several times.
export const unitIdsLedBy = (req: PayloadRequest): Promise<number[]> => {
  const cached = req.context.unitIdsLedBy as Promise<number[]> | undefined
  if (cached) return cached
  const ids = unitsLedBy(req.payload, req.user, req).then((units) => units.map(({ id }) => id))
  req.context.unitIdsLedBy = ids
  return ids
}

export const isUnitLeader = async (req: PayloadRequest): Promise<boolean> => (await unitIdsLedBy(req)).length > 0
