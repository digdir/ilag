// The site's menu, from the design's «Temaoversikt»: groups of pages, each
// page in its group's folder (`/organisering/...`), except Folk at `/folk`.
// A page is `built` once it exists; the others are shown without a link, so
// the structure is visible.

export interface NavPage {
  label: string
  href: string
  built: boolean
}

export interface NavGroup {
  label: string
  pages: NavPage[]
}

export const NAV: NavGroup[] = [
  {
    label: 'Styring',
    pages: [
      { label: 'Styringsfundament', href: '/styring/styringsfundament', built: true },
      { label: 'Prinsipper', href: '/styring/prinsipper', built: true },
      { label: 'Porteføljestyring', href: '/styring/portefolje', built: true },
    ],
  },
  {
    label: 'Organisering',
    pages: [
      { label: 'Team', href: '/organisering/team', built: true },
      { label: 'Teamtyper', href: '/organisering/teamtyper', built: true },
      { label: 'Linjeorganisasjon', href: '/organisering/linjeorganisasjon', built: true },
      { label: 'Innsatsområder', href: '/organisering/innsatsomrader', built: true },
      { label: 'Roller', href: '/organisering/roller', built: true },
      { label: 'Folk', href: '/folk', built: true },
    ],
  },
  {
    label: 'Verktøy',
    pages: [
      { label: 'Verktøykasse', href: '/verktoy/verktoykasse', built: true },
      { label: 'Begreper', href: '/verktoy/begreper', built: true },
      { label: 'Veiviser', href: '/verktoy/veiviser', built: true },
    ],
  },
]

/** The statements about ilag (NF-14), under «Om tjenesten» in the menu and the palette, and in the footer. */
export const STATEMENTS = [
  { label: 'Personvernerklæring', href: '/personvernerklaering' },
  { label: 'Tilgjengelighetserklæring', href: '/tilgjengelighetserklaering' },
]

/** Whether `pathname` is `path` or a page below it. */
export const isWithin = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`)

/** The groups in the menu: those with at least one built page. */
export const mainMenu = (nav: NavGroup[] = NAV) =>
  nav.filter((group) => group.pages.some((page) => page.built))

/**
 * «Mer under …» at the bottom of a page: the other built pages in the group
 * of the menu page `pathname` is or is below. Null outside the menu, or when
 * the group has no other page.
 */
export function moreUnder(pathname: string, nav: NavGroup[] = NAV): NavGroup | null {
  const built = (page: NavPage) => page.built
  for (const group of nav) {
    const here = group.pages.find((page) => built(page) && isWithin(pathname, page.href))
    if (!here) continue
    const pages = group.pages.filter((page) => built(page) && page !== here)
    return pages.length ? { label: group.label, pages } : null
  }
  return null
}

/** A link in the breadcrumbs. */
export interface Crumb {
  label: string
  href: string
}

/** The front page, where every trail starts. */
export const HOME: Crumb = { label: 'Hjem', href: '/' }

/**
 * The breadcrumbs for every page but the front page, from «Hjem»: on a menu
 * page, the page itself; below one, such as a team at
 * `/organisering/team/7`, the menu page, then `trail`, then the page itself
 * as `current`, if it was found; outside the menu, the page itself as
 * `current`, or else as `title`. Null on the front page.
 */
export function breadcrumbs(
  pathname: string,
  { trail = [], current, title }: { trail?: Crumb[]; current?: string | null; title?: string } = {},
  nav: NavGroup[] = NAV,
): Crumb[] | null {
  if (pathname === '/') return null
  const here = (label: string | null | undefined) => (label ? [{ label, href: pathname }] : [])
  const pages = nav.flatMap((group) => group.pages).filter((page) => page.built)
  const menuPage = pages.find((page) => page.href === pathname)
  if (menuPage) return [HOME, { label: menuPage.label, href: menuPage.href }]
  const above = pages.find((page) => pathname.startsWith(`${page.href}/`))
  if (!above) return [HOME, ...here(current ?? title)]
  return [HOME, { label: above.label, href: above.href }, ...trail, ...here(current)]
}
