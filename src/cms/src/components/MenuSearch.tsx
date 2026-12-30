import type { Payload, ServerProps, TypedUser } from 'payload'
import React, { cache } from 'react'

import { isAdmin } from '@/access/isAdmin'
import { canEditSharedContent } from '@/access/isEditor'
import { teamsEditedBy } from '@/access/teamEditor'
import { toolsResponsibleFor } from '@/access/toolEditor'

import { feedbackLinks } from './feedback/feedbackLinks'
import type { OwnContent } from './menuSearchContent'
import { MenuSearchField } from './MenuSearchField'

// The teams and tools the search is limited to, for those who edit only their
// own, as in the lists in the admin panel. Not access control: everyone signed
// in may read them all.
const ownContent = cache(async (payload: Payload, user: TypedUser): Promise<OwnContent> => {
  const [team, tools] = await Promise.all([
    isAdmin(user) ? undefined : teamsEditedBy(payload, user),
    canEditSharedContent(user) ? undefined : toolsResponsibleFor(payload, user),
  ])
  return { ...(team && { team }), ...(tools && { verktoy: tools.map(({ id }) => id) }) }
})

// The search field in the header of every page, which leads to anything in the
// menu, which is often closed, and to the content in it. The feedback links are
// looked up here; the collections and globals are the ones the field finds in
// the menu itself.
export async function MenuSearch({ payload, user }: ServerProps) {
  if (!payload || !user) return null
  const [feedback, own] = await Promise.all([feedbackLinks(payload, user), ownContent(payload, user)])
  return <MenuSearchField feedback={feedback.map(({ href, label }) => ({ label, value: href }))} own={own} />
}
