import { describe, expect, it } from 'vitest'

import { breadcrumbs, isWithin, mainMenu, moreUnder, type NavGroup } from '../src/lib/navigation'

const nav: NavGroup[] = [
  {
    label: 'Organisering',
    pages: [
      { label: 'Linjeorganisasjon', href: '/organisering/linjeorganisasjon', built: false },
      { label: 'Team', href: '/organisering/team', built: true },
      { label: 'Roller', href: '/organisering/roller', built: true },
    ],
  },
  { label: 'Folk', pages: [{ label: 'Folk', href: '/folk', built: true }] },
  { label: 'Styring', pages: [{ label: 'Prinsipper', href: '/styring/prinsipper', built: false }] },
]

describe('navigation', () => {
  it('counts a path and the pages below it as within, but not a longer name', () => {
    expect(isWithin('/organisering', '/organisering')).toBe(true)
    expect(isWithin('/organisering/team/42', '/organisering')).toBe(true)
    expect(isWithin('/organiseringer', '/organisering')).toBe(false)
  })

  it('lists the groups that have a built page in the main menu', () => {
    expect(mainMenu(nav).map((group) => group.label)).toEqual(['Organisering', 'Folk'])
  })

  describe('breadcrumbs', () => {
    const home = { label: 'Hjem', href: '/' }

    it('start from «Hjem» and the menu page above, and end with the page itself', () => {
      expect(breadcrumbs('/organisering/team/7', { current: 'Team Skjemabygger' }, nav)).toEqual([
        home,
        { label: 'Team', href: '/organisering/team' },
        { label: 'Team Skjemabygger', href: '/organisering/team/7' },
      ])
    })

    it('put the trail between the menu page and the page itself', () => {
      const trail = [{ label: 'Divisjon', href: '/folk/divisjon' }]

      expect(breadcrumbs('/folk/1', { trail, current: 'Kari' }, nav)?.map((c) => c.label)).toEqual([
        'Hjem',
        'Folk',
        'Divisjon',
        'Kari',
      ])
    })

    it('end with the menu page when the page itself was not found, without the title', () => {
      expect(breadcrumbs('/folk/42', { title: 'Fant ikke personen' }, nav)).toEqual([
        home,
        { label: 'Folk', href: '/folk' },
      ])
    })

    it('are «Hjem» and the page on a menu page', () => {
      expect(breadcrumbs('/organisering/team', { title: 'Teamoversikt' }, nav)).toEqual([
        home,
        { label: 'Team', href: '/organisering/team' },
      ])
    })

    it('name a page outside the menu, or below a page not built yet, by `current` or else its title', () => {
      expect(breadcrumbs('/logg-inn', { title: 'Logg inn' }, nav)).toEqual([
        home,
        { label: 'Logg inn', href: '/logg-inn' },
      ])
      expect(breadcrumbs('/organisering/linjeorganisasjon/2', { current: 'FEL', title: 'x' }, nav)).toEqual([
        home,
        { label: 'FEL', href: '/organisering/linjeorganisasjon/2' },
      ])
    })

    it('are none on the front page', () => {
      expect(breadcrumbs('/', { title: 'ilag' }, nav)).toBeNull()
    })
  })

  describe('«Mer under …»', () => {
    it('lists the other built pages in the group, also below a page', () => {
      const team = moreUnder('/organisering/team', nav)
      expect(team?.label).toBe('Organisering')
      expect(team?.pages.map((page) => page.label)).toEqual(['Roller'])
      expect(moreUnder('/organisering/team/7', nav)?.pages.map((page) => page.label)).toEqual(['Roller'])
    })

    it('is none outside the menu or when the group has no other page', () => {
      expect(moreUnder('/', nav)).toBeNull()
      expect(moreUnder('/logg-inn', nav)).toBeNull()
      expect(moreUnder('/folk/1', nav)).toBeNull()
    })
  })
})
