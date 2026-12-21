import type { FieldHook, PayloadRequest, Where } from 'payload'

import type { User } from '../payload-types'

import { canEditSharedContent } from './isEditor'
import { isSignedIn } from './isSignedIn'
import { idOf } from '../utils/ids'

// The content owner of a page (`contentOwner` on Sider) may change its text
// (NF-15), alongside the administrators and redaktører who maintain them all.

type PageUser = Pick<User, 'roles' | 'pageKeys'> | null | undefined

// The keys of the pages the user owns, on the user itself, so the admin
// panel's `hidden`, which gets no request, can tell. Looked up when the user is
// read, which also happens when a request is authenticated; never stored.
export const pageKeysOfUser: FieldHook = async ({ data, req }) => {
  const personId = idOf(data?.person)
  if (!personId) return []
  if (req.user && req.user.collection === 'brukere' && req.user.id !== data?.id) return undefined
  const { docs } = await req.payload.find({
    collection: 'sider',
    where: { contentOwner: { equals: personId } },
    select: { key: true },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    req,
  })
  return docs.map((d) => d.key)
}

/** Whether the user owns any page; they may then use the admin panel. */
export const isPageOwner = (user: PageUser): boolean => Boolean(user?.pageKeys?.length)

/** Whether the user is the content owner of the page `key`. */
export const ownsPage = (user: PageUser, key: string): boolean =>
  Boolean(user?.pageKeys?.some((k) => k === key))

/** Whether the user may change the text of the page `key`: its owner, administrators and redaktører. */
export const canEditPage = (user: PageUser, key: string): boolean => canEditSharedContent(user) || ownsPage(user, key)

// Everything for administrators and redaktører, the user's own pages for their
// owners, and nothing for everyone else.
export const ownPages = (user: PayloadRequest['user']): boolean | Where => {
  if (canEditSharedContent(user)) return true
  const personId = isSignedIn(user) && idOf(user?.person)
  return personId ? { contentOwner: { equals: personId } } : false
}
