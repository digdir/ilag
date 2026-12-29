// Fetches a page when the pointer or focus rests on a link to it, so it is
// often there already at the click. Astro's own `prefetchAll` would take every
// link on the origin, which in tt02 and production includes the CMS: the admin
// panel, files and the login with Entra ID, which must not start by itself.

/** How long to rest on a link first, so moving across a list fetches nothing. */
const DELAY = 80

/** How long the browser may use a preloaded page, in seconds. */
export const PRELOAD_MAX_AGE = 30

const NOT_PAGES = /^\/(admin|api|media|_astro|_next|logg-inn|logg-ut|health)(\/|$)|\.\w+$/

/** Whether `link` leads to another of ilag's own pages. */
export const isPageLink = (link: HTMLAnchorElement, here: { origin: string }) => {
  if (!link.href || link.hasAttribute('download')) return false
  const url = new URL(link.href)
  return url.origin === here.origin && !NOT_PAGES.test(url.pathname)
}

/** Calls `prefetch`, from `astro:prefetch`, for page links the visitor seems about to open. */
export function preloadLinks(prefetch: (url: string) => void, doc: Document = document, here: { origin: string } = location) {
  let resting: HTMLAnchorElement | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const rest = (event: Event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]')
    // Moving between the parts of one link, such as its icon and text.
    if (link === resting) return
    clearTimeout(timer)
    resting = link
    if (link && isPageLink(link, here)) timer = setTimeout(() => prefetch(link.href), DELAY)
  }
  doc.addEventListener('pointerover', rest, { passive: true })
  doc.addEventListener('focusin', rest, { passive: true })
}

/**
 * Whether a request is for a page to have ready, not to show now: a
 * `<link rel="prefetch">`, or a script's fetch, which Safari uses instead and
 * the veiviser's steps too.
 */
export const isPreload = (headers: Headers) =>
  /\bprefetch\b/.test(headers.get('Sec-Purpose') ?? '') || headers.get('Sec-Fetch-Dest') === 'empty'
