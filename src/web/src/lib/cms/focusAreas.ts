import { authHeaders, sdk, type FocusAreas } from '@ilag/shared'

// The text about innsatsområder and the areas (IO-01, IO-07), as the visitor
// may read them: the published version, also for those who see drafts in the
// admin panel.
export const getFocusAreas = (cookie: string | null): Promise<FocusAreas> =>
  sdk.findGlobal({ slug: 'innsatsomrader' }, { headers: authHeaders(cookie) })
