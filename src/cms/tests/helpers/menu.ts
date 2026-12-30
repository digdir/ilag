import type { CollectionSlug, GlobalSlug, Payload } from 'payload'

import type { User } from '@/payload-types'

/** Whether a collection or global is hidden from the user in the admin panel, menu and edit pages alike. */
export const hiddenFrom = (payload: Payload, slug: CollectionSlug | GlobalSlug, user: User): boolean => {
  const entity = [...payload.config.collections, ...payload.config.globals].find((e) => e.slug === slug)!
  const rule = entity.admin?.hidden
  return typeof rule === 'function' ? rule({ user: { ...user, collection: 'brukere' } } as never) : Boolean(rule)
}
