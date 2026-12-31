import type { PayloadRequest } from 'payload'

import { isAdmin } from './isAdmin'
import { isEditor } from './isEditor'
import { isHr } from './isHr'
import { isTeamEditor } from './teamEditor'
import { isPageOwner } from './pageOwner'
import { isToolEditor } from './toolEditor'
import { isUnitLeader } from './unitLeader'

// Who may use the admin panel: administrators, redaktører, who maintain shared
// content, HR, who maintain units and people beside the import, the teameiere
// and teamledere who edit their teams (TO-08, RO-06), those responsible for a
// tool, who edit it (VK-10), the content owners of a page, who edit its text
// (NF-15), and unit leaders, who edit and approve their unit's mandate (LO-03).
// `access.admin` on Brukere, and `canAccessAdmin` on the user's own user, which
// the frontend shows the CMS button by.
export const mayUseAdminPanel = async ({ req }: { req: PayloadRequest }): Promise<boolean> =>
  isAdmin(req.user) ||
  isEditor(req.user) ||
  isHr(req.user) ||
  (await isTeamEditor(req)) ||
  (await isToolEditor(req)) ||
  isPageOwner(req.user) ||
  (await isUnitLeader(req))
