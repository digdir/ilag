import type { CatalogItem, CatalogKind, CoreContract } from '@ilag/contract'
import type { CollectionSlug, PayloadRequest } from 'payload'

import { isSignedIn } from '../access/isSignedIn'
import { asVisitor } from './asVisitor'

// The named things across the core, such as concepts, tools and teams, with
// their pages. Only the name, never the people in a team or unit.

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

export const catalogContract = (req: PayloadRequest): Pick<CoreContract, 'catalog' | 'catalogItem'> => {
  const signedIn = isSignedIn(req.user)
  return {
    catalog: async (kind) => {
      if (!signedIn) return []
      const { docs } = await req.payload.find({
        collection: catalogSources[kind].collection,
        pagination: false,
        depth: 0,
        sort: 'name',
        select: { name: true },
        ...asVisitor(req),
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
        ...asVisitor(req),
      })
      return docs[0] ? toCatalogItem(kind, docs[0] as { id: number; name?: string }) : null
    },
  }
}
