// After a link from another ilag page, focus goes to the page's heading, so
// keyboard and screen reader users start at the content, as in the ilag 2.0
// design. Not on the first page of a visit, a reload, back or forward, or a
// link to a place on the page, so the skip link stays first there, and not
// when something on the page has already taken focus, such as a field with
// an error.
export function focusHeading(doc: Document = document) {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  if (entry?.type !== 'navigate' || location.hash || !doc.referrer) return
  const from = new URL(doc.referrer)
  if (from.origin !== location.origin || from.pathname === location.pathname) return
  if (doc.activeElement && doc.activeElement !== doc.body) return
  const heading = doc.querySelector<HTMLElement>('main h1')
  if (!heading) return
  heading.tabIndex = -1
  heading.focus({ preventScroll: true })
}
