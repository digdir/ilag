import type { FieldHook, PayloadRequest } from 'payload'

import { teamsEditedBy } from './teamEditor'
import { toolsResponsibleFor } from './toolEditor'
import { unitsLedBy } from './unitLeader'

export const EDITED_CONTENT = ['team', 'verktoy', 'enheter'] as const

// What the user edits because of who they are, not their roles: teams as
// teameier or teamleder (TO-08), tools as the one responsible (VK-10), and
// for units, their mandate, as the unit's leader (LO-03). On the user itself, so
// the admin panel's `hidden`, which gets no request, can tell. Looked up when
// the user is read, as `pageKeysOfUser`; never stored.
export const editsContentOfUser: FieldHook = async ({ data, req }) => {
  if (!data?.person) return []
  if (req.user && req.user.collection === 'brukere' && req.user.id !== data.id) return undefined
  // `req.user` isn't set yet while a request is authenticated.
  const user = { ...data, collection: 'brukere' } as PayloadRequest['user']
  const [team, verktoy, enheter] = await Promise.all([
    teamsEditedBy(req.payload, user, req),
    toolsResponsibleFor(req.payload, user, req),
    unitsLedBy(req.payload, user, req),
  ])
  const edited = { team, verktoy, enheter }
  return EDITED_CONTENT.filter((content) => edited[content].length > 0)
}
