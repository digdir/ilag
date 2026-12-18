import type { MandateSection } from '../types/mandate'

// The comparison of the approved mandate and its draft (TO-19) is its own
// address, `?mandat=sammenlign`, so it works without JavaScript and can be
// shared.

const PARAM = 'mandat'
const VALUE = 'sammenlign'

/** Whether the page asks for the comparison, and there is something to compare. */
export const isComparing = (url: URL, mandate: MandateSection | null | undefined) =>
  url.searchParams.get(PARAM) === VALUE && Boolean(mandate?.current && mandate.draft)

/** The page with or without the comparison, at the mandate section. */
export function comparisonHref(url: URL, on: boolean): string {
  const params = new URLSearchParams(url.searchParams)
  if (on) params.set(PARAM, VALUE)
  else params.delete(PARAM)
  const query = params.toString()
  return `${url.pathname}${query ? `?${query}` : ''}#mandat`
}
