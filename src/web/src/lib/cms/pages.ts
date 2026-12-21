import { authHeaders, sdk, type Page } from '@ilag/shared'

/** A page's key in the CMS's collection Sider (NF-15). */
export type PageKey = Page['key']

/** A page's entry: its intro, and its content owner while they still work here. */
export type PageEntry = {
  intro: string | null
  contentOwner: { id: number; name: string } | null
}

const EMPTY: PageEntry = { intro: null, contentOwner: null }

/** The entry of the page `key` (NF-15); empty when the page has none. Read as the visitor. */
export async function getPage(key: PageKey, cookie: string | null): Promise<PageEntry> {
  const { docs } = await sdk.find(
    {
      collection: 'sider',
      where: { key: { equals: key } },
      limit: 1,
      depth: 1,
      select: { intro: true, contentOwner: true },
      populate: { personer: { fullName: true, active: true } },
    },
    { headers: authHeaders(cookie) },
  )
  const page = docs[0]
  if (!page) return EMPTY
  const owner = page.contentOwner
  return {
    intro: page.intro ?? null,
    // As for a tool (VK-09): nobody is shown once they have left.
    contentOwner: typeof owner === 'object' && owner?.active ? { id: owner.id, name: owner.fullName ?? '' } : null,
  }
}
