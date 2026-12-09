import type { CoreContract, Location } from '@ilag/contract'
import type { PayloadRequest } from 'payload'

import { isSignedIn } from '../access/isSignedIn'
import { asVisitor } from './asVisitor'

// The offices, with where they are. Only the office, never the people at it.

const select = { code: true, name: true, latitude: true, longitude: true } as const

type LocationDoc = { code: string; name: string; latitude?: number | null; longitude?: number | null }

const toLocation = ({ code, name, latitude, longitude }: LocationDoc): Location => ({
  code,
  name,
  latitude: latitude ?? null,
  longitude: longitude ?? null,
})

export const locationsContract = (req: PayloadRequest): Pick<CoreContract, 'locations' | 'location'> => {
  const signedIn = isSignedIn(req.user)
  return {
    locations: async () => {
      if (!signedIn) return []
      const { docs } = await req.payload.find({ collection: 'lokasjoner', pagination: false, depth: 0, select, ...asVisitor(req) })
      return docs.map(toLocation)
    },
    location: async (code) => {
      if (!signedIn) return null
      const { docs } = await req.payload.find({
        collection: 'lokasjoner',
        where: { code: { equals: code } },
        limit: 1,
        depth: 0,
        select,
        ...asVisitor(req),
      })
      return docs[0] ? toLocation(docs[0]) : null
    },
  }
}
