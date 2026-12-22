import { authHeaders, sdk, type FocusAreas } from '@ilag/shared'

import type { FocusArea } from '../../types/focusArea'

// The text about innsatsområder and the areas (IO-01, IO-07), as the visitor
// may read them: the published version, also for those who see drafts in the
// admin panel.
export const getFocusAreas = async (cookie: string | null): Promise<Omit<FocusAreas, 'areas'> & { areas: FocusArea[] }> => {
  const { areas, ...page } = await sdk.findGlobal(
    { slug: 'innsatsomrader', depth: 1, populate: { personer: { fullName: true, active: true } } },
    { headers: authHeaders(cookie) },
  )
  return {
    ...page,
    areas: (areas ?? []).map(({ responsible, ...area }) => ({
      ...area,
      // As for a tool (VK-09): nobody is shown once they have left.
      responsible:
        typeof responsible === 'object' && responsible?.active
          ? { id: responsible.id, name: responsible.fullName ?? '' }
          : null,
    })),
  }
}
