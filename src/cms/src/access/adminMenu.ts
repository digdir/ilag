import type { CollectionAdminOptions } from 'payload'

import { isAdmin } from './isAdmin'
import { canEditSharedContent } from './isEditor'
import { canEditOrganisation } from './isHr'
import { isPageOwner } from './pageOwner'

// For `admin.hidden`: a collection is only in the admin panel's menu for those
// who can change it. Not access control; read access is unchanged. The admin
// panel passes its client-side user, which has no `collection` and types its
// fields as `any`, so only the roles are handed on. Payload also refuses the
// edit page of a hidden collection, so nothing may be hidden from someone who
// can change some of it.
type Hidden = Exclude<CollectionAdminOptions['hidden'], boolean | undefined>

// Collections only administrators change.
export const hiddenUnlessAdmin: Hidden = ({ user }) => !isAdmin({ roles: user?.roles })

// Shared content that redaktører change too.
export const hiddenUnlessSharedContentEditor: Hidden = ({ user }) =>
  !canEditSharedContent({ roles: user?.roles })

// Units and people, which HR changes too.
export const hiddenUnlessOrganisationEditor: Hidden = ({ user }) =>
  !canEditOrganisation({ roles: user?.roles })

// The pages, whose content owners change their own (NF-15).
export const hiddenUnlessPageEditor: Hidden = ({ user }) =>
  !canEditSharedContent({ roles: user?.roles }) && !isPageOwner({ pageKeys: user?.pageKeys })

// Teams and their members, which teameiere and teamledere change for their own
// teams.
export const hiddenUnlessTeamEditor: Hidden = ({ user }) =>
  !isAdmin({ roles: user?.roles }) && !user?.editsContent?.includes('team')

// Mandates, which team editors change for their teams and unit leaders for
// their units (LO-03).
export const hiddenUnlessMandateEditor: Hidden = ({ user }) =>
  !isAdmin({ roles: user?.roles }) &&
  !user?.editsContent?.includes('team') &&
  !user?.editsContent?.includes('enheter')

// Tools, which those responsible for one change too.
export const hiddenUnlessToolEditor: Hidden = ({ user }) =>
  !canEditSharedContent({ roles: user?.roles }) && !user?.editsContent?.includes('verktoy')
