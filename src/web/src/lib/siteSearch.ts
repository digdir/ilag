import type { SearchHit } from '../types/search'

// The search across ilag (FS-01) from the browser, shared by the search in
// the header and the palette (FS-09). The CMS does the matching, through
// /sok.json; see `lib/cms/search.ts`.

/** A short pause after the last key, so a fast typist sends one search. */
export const SEARCH_DELAY_MS = 200

/** The hits for `query`. Throws when the search fails, but not when it's aborted. */
export async function fetchHits(query: string, signal: AbortSignal): Promise<SearchHit[]> {
  const response = await fetch(`/sok.json?q=${encodeURIComponent(query)}`, { signal })
  if (!response.ok) throw new Error(`The search answered ${response.status}`)
  return response.json()
}
