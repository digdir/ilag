import type { MandateSection } from '../types/mandate'

// The comparison of the approved mandate and its draft (TO-19) is its own
// address, `?mandat=sammenlign`, so it works without JavaScript and can be
// shared. It is on the mandate's own page.

const PARAM = 'mandat'
const VALUE = 'sammenlign'

/** Whether the page asks for the comparison, and there is something to compare. */
export const isComparing = (url: URL, mandate: MandateSection | null | undefined) =>
  url.searchParams.get(PARAM) === VALUE && Boolean(mandate?.current && mandate.draft)

/** The mandate page at `path`, with or without the comparison. */
export const comparisonHref = (path: string, on: boolean) => (on ? `${path}?${PARAM}=${VALUE}` : path)
