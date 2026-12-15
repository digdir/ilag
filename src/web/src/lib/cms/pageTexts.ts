import { authHeaders, sdk, type PageTexts } from '@ilag/shared'

// The intros of the pages that list a collection, from the global «Sidetekster» (NF-06).
export const getPageTexts = (cookie: string | null): Promise<PageTexts> =>
  sdk.findGlobal({ slug: 'sidetekster' }, { headers: authHeaders(cookie) })
