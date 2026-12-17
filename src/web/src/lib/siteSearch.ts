import type { SearchHit, SearchKind } from '../types/search'

// The search across ilag (FS-01) from the browser, shared by the search in
// the header, the palette (FS-09) and the person picker (TB-07). The CMS does the matching, through
// /sok.json; see `lib/cms/search.ts`.

/** A short pause after the last key, so a fast typist sends one search. */
export const SEARCH_DELAY_MS = 200

/** The hits for `query`, of one type with `type`. Throws when the search fails, but not when it's aborted. */
export async function fetchHits(query: string, signal: AbortSignal, type?: SearchKind): Promise<SearchHit[]> {
  const params = new URLSearchParams({ q: query, ...(type && { type }) })
  const response = await fetch(`/sok.json?${params}`, { signal })
  if (!response.ok) throw new Error(`The search answered ${response.status}`)
  return response.json()
}
