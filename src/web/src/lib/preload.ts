// Fetches a page when the pointer or focus rests on a link to it, or presses it,
// so it is often there already at the click. Not with Astro's prefetch: it takes
// every link on the origin, which in tt02 and production includes the CMS and the
// login with Entra ID, and never fetches a page again once it is too old to use.

/** How long to rest on a link first, so moving across a list fetches nothing. */
const DELAY = 80

/** How long the browser may use a preloaded page, in seconds. */
export const PRELOAD_MAX_AGE = 30

const NOT_PAGES = /^\/(admin|api|media|_astro|_next|logg-inn|logg-ut|health)(\/|$)|\.\w+$/

type Here = Pick<Location, 'origin' | 'pathname' | 'search'>

/** Whether `url` is one of ilag's own pages, not the CMS, a file or the login. */
export const isPage = (url: URL, here: Pick<Location, 'origin'>) => url.origin === here.origin && !NOT_PAGES.test(url.pathname)

const isOtherPage = (link: HTMLAnchorElement, here: Here) => {
  if (link.hasAttribute('download')) return false
  const url = new URL(link.href)
  return isPage(url, here) && (url.pathname !== here.pathname || url.search !== here.search)
}

/** The link a click on `target` opens: the one it is in, or the one its card passes clicks on to. */
function linkAt(target: Element): HTMLAnchorElement | null {
  const hit = target.closest('a[href], button, input, select, textarea, label, summary, [data-clickdelegatefor]')
  const id = hit?.getAttribute('data-clickdelegatefor')
  const link = id ? hit!.ownerDocument.getElementById(id) : hit
  return link?.matches('a[href]') ? (link as HTMLAnchorElement) : null
}

/** Calls `fetchPage` for page links the visitor seems about to open. */
export function preloadLinks(fetchPage = preload, doc: Document = document, here: Here = location) {
  const fetchedAt = new Map<string, number>()
  let resting: HTMLAnchorElement | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const load = (link: HTMLAnchorElement) => {
    clearTimeout(timer)
    const url = link.href.replace(/#.*/, '')
    if (Date.now() - (fetchedAt.get(url) ?? -Infinity) < PRELOAD_MAX_AGE * 1000) return
    fetchedAt.set(url, Date.now())
    fetchPage(url)
  }

  const rest = (event: Event) => {
    const link = linkAt(event.target as Element)
    // Moving between the parts of one link or card, such as its icon and text.
    if (link === resting) return
    clearTimeout(timer)
    resting = link
    if (link && isOtherPage(link, here)) timer = setTimeout(() => load(link), DELAY)
  }

  // A mouse button going down comes a little before the click. A finger may be
  // about to scroll, so touch only gets the delay above.
  const press = (event: PointerEvent) => {
    const link = event.pointerType !== 'touch' && event.button === 0 ? linkAt(event.target as Element) : null
    if (link && isOtherPage(link, here)) load(link)
  }

  // The finger was scrolling.
  const cancel = () => {
    clearTimeout(timer)
    resting = null
  }

  doc.addEventListener('pointerover', rest, { passive: true })
  doc.addEventListener('focusin', rest, { passive: true })
  doc.addEventListener('pointerdown', press, { passive: true })
  doc.addEventListener('pointercancel', cancel, { passive: true })
}

/** Has the browser fetch a page to have ready, unless the visitor is saving data. */
function preload(url: string) {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
  if (connection?.saveData || connection?.effectiveType?.includes('2g')) return
  const link = document.createElement('link')
  if (link.relList.supports('prefetch')) {
    link.rel = 'prefetch'
    link.href = url
    document.head.append(link)
  } else {
    // Safari.
    fetch(url, { priority: 'low' }).catch(() => {})
  }
}

/**
 * Whether a request is for a page to have ready, not to show now: a
 * `<link rel="prefetch">`, or a script's fetch, which Safari uses instead and
 * the veiviser's steps too.
 */
export const isPreload = (headers: Headers) =>
  /\bprefetch\b/.test(headers.get('Sec-Purpose') ?? '') || headers.get('Sec-Fetch-Dest') === 'empty'
