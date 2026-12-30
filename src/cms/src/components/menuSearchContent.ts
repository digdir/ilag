import { formatAdminURL } from 'payload/shared'

import type { SearchResult } from '@/payload-types'

// Finds content for the search in the admin panel, in the same index as the
// website's search (ADR-0010).

export type ContentCollection = SearchResult['doc']['relationTo']

/** The only documents to find in a collection, for those who edit no more than their own. */
export type OwnContent = Partial<Record<ContentCollection, number[]>>

export interface ContentHit {
  collection: ContentCollection
  href: string
  label: string
}

const LIMIT = 20

/** The query for documents in `collections` whose name has every word of `text`. */
export const contentQuery = (text: string, collections: ContentCollection[], own: OwnContent): string => {
  const params = new URLSearchParams({ depth: '0', limit: `${LIMIT}`, sort: 'priority,title' })
  params.set('where[and][0][title][like]', text)
  collections.forEach((collection, i) => {
    const path = `where[and][1][or][${i}][and]`
    params.set(`${path}[0][doc.relationTo][equals]`, collection)
    own[collection]?.forEach((id, n) => params.set(`${path}[1][doc.value][in][${n}]`, `${id}`))
  })
  return `${params}`
}

export const findContent = async (
  text: string,
  collections: ContentCollection[],
  own: OwnContent,
  { adminRoute, apiRoute, signal }: { adminRoute: string; apiRoute: string; signal: AbortSignal },
): Promise<ContentHit[]> => {
  // An empty list would otherwise be left out of the query, and find everything.
  const searched = collections.filter((collection) => own[collection]?.length !== 0)
  if (!searched.length) return []
  const response = await fetch(`${apiRoute}/sok?${contentQuery(text, searched, own)}`, {
    credentials: 'include',
    signal,
  })
  if (!response.ok) return []
  const { docs } = (await response.json()) as { docs: SearchResult[] }
  return docs.map(({ active, doc, subtitle, title }) => ({
    collection: doc.relationTo,
    href: formatAdminURL({ adminRoute, path: `/collections/${doc.relationTo}/${doc.value as number}` }),
    label: [title, subtitle, active === false && 'ikke aktiv'].filter(Boolean).join(' · '),
  }))
}
