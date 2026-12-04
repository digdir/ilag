import { CONTRACT_VERSION, type CoreContract, type Location } from '@ilag/contract'
import type { PayloadRequest } from 'payload'

import { isAdmin } from '../access/isAdmin'
import { isSignedIn } from '../access/isSignedIn'

// The core's contract with modules through the Local API (ADR-0012, point 6),
// for integrated modules. It reads as the request's user, never with
// overrideAccess, so the core's access functions decide what a module gets.
// The REST endpoints in ./endpoints.ts answer with this too, so both
// implementations give the same answers.

type LocationDoc = { code: string; name: string; latitude?: number | null; longitude?: number | null }

const toLocation = ({ code, name, latitude, longitude }: LocationDoc): Location => ({
  code,
  name,
  latitude: latitude ?? null,
  longitude: longitude ?? null,
})

export const localContract = (req: PayloadRequest): CoreContract => {
  const asVisitor = { req, user: req.user, overrideAccess: false } as const
  const signedIn = isSignedIn(req.user)
  return {
    version: CONTRACT_VERSION,
    visitor: async () => ({ signedIn, admin: signedIn && isAdmin(req.user) }),
    locations: async () => {
      if (!signedIn) return []
      const { docs } = await req.payload.find({
        collection: 'lokasjoner',
        pagination: false,
        depth: 0,
        // Only the office, never the people at it.
        select: { code: true, name: true, latitude: true, longitude: true },
        ...asVisitor,
      })
      return docs.map(toLocation)
    },
    location: async (code) => {
      if (!signedIn) return null
      const { docs } = await req.payload.find({
        collection: 'lokasjoner',
        where: { code: { equals: code } },
        limit: 1,
        depth: 0,
        select: { code: true, name: true, latitude: true, longitude: true },
        ...asVisitor,
      })
      return docs[0] ? toLocation(docs[0]) : null
    },
  }
}
