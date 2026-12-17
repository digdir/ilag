import type { SearchHit, SearchKind } from '../types/search'

// The search across ilag (FS-01) from the browser, shared by the search in
// the header, the palette (FS-09) and the person picker (TB-07). The CMS does
// the matching, through /sok.json; see `lib/cms/search.ts`.
//
// - `searchList` searches as you type and shows the hits in a list.
// - `searchAsYouType` is the same without a list, for showing them another way.

/** The shortest search that is sent, so one letter doesn't list everything. */
export const MIN_QUERY_LENGTH = 2

/** A short pause after the last key, so a fast typist sends one search. */
const SEARCH_DELAY_MS = 200

export type SearchState = 'empty' | 'short' | 'searching' | 'found' | 'none' | 'failed'

/** What to tell the visitor in each state. */
export const SEARCH_STATUS: Record<SearchState, string> = {
  empty: '',
  short: `Skriv minst ${MIN_QUERY_LENGTH} tegn`,
  searching: 'Søker …',
  found: '',
  none: 'Ingen treff',
  failed: 'Søket virker ikke akkurat nå',
}

async function fetchHits(query: string, signal: AbortSignal, type?: SearchKind): Promise<SearchHit[]> {
  const params = new URLSearchParams({ q: query, ...(type && { type }) })
  const response = await fetch(`/sok.json?${params}`, { signal })
  if (!response.ok) throw new Error(`The search answered ${response.status}`)
  return response.json()
}

/**
 * Searches while the visitor types: call `search` with what is in the field on
 * every change, and `stop` to drop a search that is under way. `show` gets each
 * new state, with the hits when there are any. Only hits of one type with `type`.
 * `search` resolves to the hits, or never when a newer search replaces it.
 */
export function searchAsYouType(show: (state: SearchState, hits: SearchHit[]) => void, type?: SearchKind) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: AbortController | undefined

  const stop = () => {
    clearTimeout(timer)
    pending?.abort()
  }

  const search = async (text: string): Promise<SearchHit[]> => {
    stop()
    const query = text.trim()
    if (query.length < MIN_QUERY_LENGTH) {
      show(query ? 'short' : 'empty', [])
      return []
    }
    show('searching', [])
    const { signal } = (pending = new AbortController())
    await new Promise((resolve) => (timer = setTimeout(resolve, SEARCH_DELAY_MS)))
    try {
      const hits = await fetchHits(query, signal, type)
      show(hits.length ? 'found' : 'none', hits)
      return hits
    } catch {
      if (!signal.aborted) show('failed', [])
      return []
    }
  }

  return { search, stop }
}

/**
 * `searchAsYouType` with the hits in `list`, a `u-datalist`. `option` makes the
 * element for a hit. Without hits, the list says why in a `p.status`.
 */
export function searchList(list: HTMLElement, option: (hit: SearchHit) => HTMLElement, type?: SearchKind) {
  return searchAsYouType((state, hits) => {
    if (!SEARCH_STATUS[state]) return list.replaceChildren(...hits.map(option))
    const status = document.createElement('p')
    status.className = 'status'
    status.textContent = SEARCH_STATUS[state]
    list.replaceChildren(status)
  }, type)
}

/** A hit's name, with what it is below: «Team», or «Person · Rådgiver». */
export function hitText(hit: SearchHit): HTMLElement[] {
  const title = document.createElement('span')
  title.className = 'title'
  title.textContent = hit.title
  const meta = document.createElement('span')
  meta.className = 'meta'
  meta.textContent = [hit.kindLabel, hit.subtitle].filter(Boolean).join(' · ')
  return [title, meta]
}
