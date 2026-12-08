import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { describe, expect, it } from 'vitest'

import SiteHeader from '../src/components/SiteHeader.astro'
import { parse } from './dom'

const kari = {
  email: 'kari@digdir.no',
  firstName: 'Kari',
  lastName: 'Nordmann',
} as App.Locals['user']

const render = async (props: { user?: App.Locals['user']; pathname: string }) => {
  const container = await AstroContainer.create()
  return parse(await container.renderToString(SiteHeader, { props }))
}

type Page = Awaited<ReturnType<typeof render>>

/** The panel a header button opens, as a native popover. */
const panelOf = (page: Page, button: string) => {
  // Not another button with the same name, such as the search's Søk.
  const opener = page
    .getAllByRole('button', { name: button })
    .find((element) => element.hasAttribute('popovertarget'))!
  const id = opener.getAttribute('popovertarget')!
  const panel = page.container.querySelector(`#${id}`)!
  expect(panel.hasAttribute('popover')).toBe(true)
  return panel as HTMLElement
}

describe('site header', () => {
  it('links the logo to the front page', async () => {
    const page = await render({ user: kari, pathname: '/' })

    expect(page.getByRole('link', { name: 'ilag' }).getAttribute('href')).toBe('/')
  })

  describe('user menu', () => {
    it('opens from the logged-in user, with a way to log out', async () => {
      const page = await render({ user: kari, pathname: '/' })

      const menu = panelOf(page, 'Kari Nordmann')
      const logOut = page.getByRole('button', { name: 'Logg ut' })
      expect(menu.contains(logOut)).toBe(true)
      const form = page.container.querySelector(`form#${logOut.getAttribute('form')}`)!
      expect(form.getAttribute('method')).toBe('post')
      expect(form.getAttribute('action')).toBe('/logg-ut')
    })

    it('links to the CMS for someone who may use the admin panel', async () => {
      const page = await render({ user: { ...kari!, canAccessAdmin: true }, pathname: '/' })

      expect(page.getByRole('link', { name: 'CMS' }).getAttribute('href')).toBe('http://localhost:3000/admin')
    })

    it('leaves the CMS link out for someone who may not use the admin panel', async () => {
      const page = await render({ user: { ...kari!, canAccessAdmin: false }, pathname: '/' })

      expect(page.queryByRole('link', { name: 'CMS' })).toBeNull()
      expect(page.container.querySelector('a[href$="/admin"]')).toBeNull()
    })
  })

  describe('menu', () => {
    it('opens «Temaoversikt» from the Meny button', async () => {
      const page = await render({ user: kari, pathname: '/' })

      const panel = panelOf(page, 'Meny')
      expect(panel.contains(page.getByRole('navigation', { name: 'Meny' }))).toBe(true)
      expect(page.getByRole('heading', { name: 'Temaoversikt', level: 2 })).toBeTruthy()
    })

    it('lists the groups, with Folk under Organisering', async () => {
      const page = await render({ user: kari, pathname: '/' })

      const groups = page.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
      expect(groups).toEqual(['Styring', 'Organisering', 'Verktøy', 'Om tjenesten'])
      const organisering = page.getByRole('heading', { name: 'Organisering' }).closest('section')!
      expect(organisering.querySelector('a[href="/folk"]')?.textContent?.trim()).toBe('Folk')
    })

    it('marks the current page, also on a page below it', async () => {
      const page = await render({ user: kari, pathname: '/organisering/team/42' })

      expect(page.getByRole('link', { name: 'Team', current: 'page' }).getAttribute('href')).toBe('/organisering/team')
      expect(page.container.querySelectorAll('[aria-current]')).toHaveLength(1)
    })

    it('marks nothing as current outside the menu, or on a path that only starts the same', async () => {
      for (const pathname of ['/', '/organisering/teamtyper']) {
        const page = await render({ user: kari, pathname })

        expect(page.container.querySelector('[aria-current]'), pathname).toBeNull()
      }
    })

    it('shows pages not built yet without a link', async () => {
      const page = await render({ user: kari, pathname: '/' })

      expect(page.getByText('Innsatsområde').textContent).toBe('Innsatsområde (kommer snart)')
      expect(page.queryByRole('link', { name: /Innsatsområde/ })).toBeNull()
    })

    it("opens the footer's «Meld fra om feil» dialog, except on the report page itself", async () => {
      const page = await render({ user: kari, pathname: '/' })

      const report = page.getByRole('button', { name: 'Meld fra om feil' })
      expect(report.getAttribute('command')).toBe('show-modal')
      expect(report.getAttribute('commandfor')).toBe('meld-fra')

      const reportPage = await render({ user: kari, pathname: '/meld-fra' })
      expect(reportPage.queryByRole('button', { name: 'Meld fra om feil' })).toBeNull()
    })
  })

  it('FS-01: has the search across ilag in the row and in the Søk panel', async () => {
    const page = await render({ user: kari, pathname: '/' })

    // The field by its label; the suggestion list the script fills is around it.
    const fields = page.getAllByLabelText('Søk i ilag')
    expect(fields).toHaveLength(2)
    for (const field of fields) {
      const search = field.closest('[data-site-search]')!
      expect(search.tagName.toLowerCase()).toBe('ds-suggestion')
      expect(search.querySelector('u-datalist')!.hasAttribute('data-nofilter')).toBe(true)
      // Søk goes to the first hit, in a search landmark.
      const form = field.closest('form')!
      expect(form.getAttribute('role')).toBe('search')
      expect(form.querySelector('button[type="submit"]')?.textContent).toBe('Søk')
    }
    const panelField = panelOf(page, 'Søk').querySelector('input')!
    expect(panelField.hasAttribute('autofocus')).toBe(true)
  })

  it('shows only the logo when nobody is logged in', async () => {
    const page = await render({ pathname: '/logg-inn' })

    expect(page.getByRole('link', { name: 'ilag' })).toBeTruthy()
    expect(page.queryByLabelText('Søk i ilag')).toBeNull()
    expect(page.queryByRole('button')).toBeNull()
    expect(page.queryByRole('navigation')).toBeNull()
    expect(page.queryByRole('link', { name: 'CMS' })).toBeNull()
  })
})
