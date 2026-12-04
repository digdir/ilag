import { CONTRACT_VERSION, type CatalogItem, type CatalogKind, type CoreContract, type Location } from '@ilag/contract'
import type { CollectionSlug, PayloadRequest } from 'payload'

import { isAdmin } from '../access/isAdmin'
import { canEditSharedContent } from '../access/isEditor'
import { isSignedIn } from '../access/isSignedIn'

// The core's contract with modules through the Local API (ADR-0012, point 6),
// for integrated modules. It reads as the request's user, never with
// overrideAccess, so the core's access functions decide what a module gets.
// The REST endpoints in ./endpoints.ts answer with this too, so both
// implementations give the same answers.

// Where each kind of named thing lives in the core, and its page in the
// frontend. The core owns its URLs, so modules get them from here.
const catalogSources: Record<CatalogKind, { collection: CollectionSlug; href: (id: string) => string }> = {
  concept: { collection: 'begreper', href: () => '/verktoy/begreper' },
  tool: { collection: 'verktoy', href: (id) => `/verktoy/verktoykasse/${id}` },
  team: { collection: 'team', href: (id) => `/organisering/team/${id}` },
  unit: { collection: 'enheter', href: (id) => `/organisering/linjeorganisasjon/${id}` },
  role: { collection: 'roller', href: (id) => `/organisering/roller/${id}` },
  'team-type': { collection: 'teamtyper', href: (id) => `/organisering/team/typer/${id}` },
}

const toCatalogItem = (kind: CatalogKind, { id, name }: { id: number | string; name?: string | null }): CatalogItem => ({
  kind,
  id: String(id),
  title: name ?? '',
  href: catalogSources[kind].href(String(id)),
})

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
    visitor: async () => ({
      signedIn,
      admin: signedIn && isAdmin(req.user),
      editor: signedIn && canEditSharedContent(req.user),
    }),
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
    catalog: async (kind) => {
      if (!signedIn) return []
      const { docs } = await req.payload.find({
        collection: catalogSources[kind].collection,
        pagination: false,
        depth: 0,
        sort: 'name',
        // Only the name, never the people in a team or unit.
        select: { name: true },
        ...asVisitor,
      })
      return docs.map((doc) => toCatalogItem(kind, doc as { id: number; name?: string }))
    },
    catalogItem: async (kind, id) => {
      if (!signedIn || !/^\d+$/.test(id)) return null
      const { docs } = await req.payload.find({
        collection: catalogSources[kind].collection,
        where: { id: { equals: Number(id) } },
        limit: 1,
        depth: 0,
        select: { name: true },
        ...asVisitor,
      })
      return docs[0] ? toCatalogItem(kind, docs[0] as { id: number; name?: string }) : null
    },
  }
}
