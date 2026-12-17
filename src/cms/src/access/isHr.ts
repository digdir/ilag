import type { User } from '../payload-types'

import { isAdmin } from './isAdmin'

// HR maintains what ilag registers about units and people beside the
// authoritative source (NF-07): a unit's leader, description and whether it
// advises all of Digdir (LO-02, LO-06), and a person's photo. Never what the
// import sets, which stays the source's. An administrator gives the role under
// Brukere. Takes only the roles, like isAdmin, so it works for `req.user` and
// for the client-side user the admin panel passes to `admin.hidden`.
export const isHr = (user: Pick<User, 'roles'> | null | undefined): boolean =>
  Boolean(user?.roles?.includes('hr'))

// Administrators and HR: who may change units and people, in the fields the
// import doesn't set.
export const canEditOrganisation = (user: Pick<User, 'roles'> | null | undefined): boolean =>
  isAdmin(user) || isHr(user)
