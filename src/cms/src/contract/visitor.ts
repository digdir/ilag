import type { CoreContract } from '@ilag/contract'
import type { PayloadRequest } from 'payload'

import { isAdmin } from '../access/isAdmin'
import { canEditSharedContent } from '../access/isEditor'
import { isSignedIn } from '../access/isSignedIn'
import { asVisitor } from './asVisitor'

// Who the visitor is, as far as a module needs to know: their roles, and the
// office of their own person. Nothing else about their person.

/** The code of the office the visitor's own person belongs to, read as the visitor. */
const ownLocationCode = async (req: PayloadRequest): Promise<string | null> => {
  const person = isSignedIn(req.user) ? req.user?.person : null
  const personId = typeof person === 'object' ? person?.id : person
  if (personId == null) return null
  const found = await req.payload.findByID({
    collection: 'personer',
    id: personId,
    depth: 1,
    select: { location: true },
    disableErrors: true,
    ...asVisitor(req),
  })
  const location = found?.location
  return typeof location === 'object' && location ? location.code : null
}

export const visitorContract = (req: PayloadRequest): Pick<CoreContract, 'visitor'> => ({
  visitor: async () => {
    const signedIn = isSignedIn(req.user)
    return {
      signedIn,
      admin: signedIn && isAdmin(req.user),
      editor: signedIn && canEditSharedContent(req.user),
      locationCode: await ownLocationCode(req),
    }
  },
})
