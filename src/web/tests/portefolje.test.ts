import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { within } from '@testing-library/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Portefolje from '../src/pages/styring/portefolje/index.astro'
import { parse } from './dom'
import { cookie, json } from './teams'

const render = async () => {
  const container = await AstroContainer.create()
  return parse(
    await container.renderToString(Portefolje, {
      request: new Request('http://localhost/styring/portefolje', { headers: { cookie } }),
    }),
  )
}

const content = {
  id: 1,
  text: 'Vi prioriterer **sammen**.\n\n## Hvem beslutter\n\nToppledergruppen.',
  links: [
    { label: 'Porteføljen 2026', href: 'https://example.com/portefolje', description: 'Alle tiltakene.' },
    { label: 'Begreper', href: '/verktoy/begreper', description: null },
  ],
  updatedAt: '2026-12-16T10:00:00.000Z',
}

// The global; the page's entry in Sider (NF-15) is empty.
const model = {
  level1: { level: 'Strategisk nivå', prioritizes: 'retning', title: 'Porteføljestyret', points: 'Prioriterer samlet innsats' },
  level2: { level: null, prioritizes: null, title: '', points: 'Uten hvem' },
  level3: { level: 'Taktisk nivå', prioritizes: 'ressurser', title: 'Linjeorganisasjonen', points: '- Fordeler kapasitet\n\nOmsetter føringer\n' },
  support: { label: 'Støtte på tvers', title: 'Porteføljekontoret', points: 'Felles oversikt\nAnalyser' },
}

const cms = (global: unknown) =>
  vi.fn(async (url: string, _init?: RequestInit) => json(url.includes('/api/globals/') ? global : { docs: [] }))

describe('PS-01: the porteføljestyring page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks the CMS for the global as the visitor', async () => {
    const fetchMock = cms(content)
    vi.stubGlobal('fetch', fetchMock)

    await render()

    const [url, init] = fetchMock.mock.calls.find(([url]) => url.includes('/api/globals/'))!
    expect(new URL(url).pathname).toBe('/api/globals/portefoljestyring')
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('says that the content is work in progress', async () => {
    vi.stubGlobal('fetch', cms(content))

    const page = await render()

    expect(page.getByText('Under arbeid')).toBeTruthy()
  })

  it('shows the text with its headings, and the links with their descriptions', async () => {
    vi.stubGlobal('fetch', cms(content))

    const page = await render()

    expect(page.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Porteføljestyring'])
    expect(page.getByRole('heading', { level: 2, name: 'Hvem beslutter' })).toBeTruthy()
    const links = page.getByRole('region', { name: 'Lenker' })
    expect(links.textContent).toContain('Alle tiltakene.')
    expect(page.getByRole('link', { name: 'Porteføljen 2026' }).getAttribute('href')).toBe('https://example.com/portefolje')
    expect(page.getByText('Sist oppdatert 16. desember 2026')).toBeTruthy()
  })

  it('leaves out the links when there are none', async () => {
    vi.stubGlobal('fetch', cms({ ...content, links: [] }))

    const page = await render()

    expect(page.getByText('Toppledergruppen.')).toBeTruthy()
    expect(page.queryByRole('region', { name: 'Lenker' })).toBeNull()
  })

  it('PS-02: draws each level inside the one above, and the support across them, without a level that has no title', async () => {
    vi.stubGlobal('fetch', cms({ ...content, model }))

    const page = await render()

    const strategic = page.getByRole('region', { name: 'Porteføljestyret' })
    const tactical = within(strategic).getByRole('region', { name: 'Linjeorganisasjonen' })
    expect(strategic.textContent).toContain('Strategisk nivå · prioriterer retning')
    expect(within(tactical).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Fordeler kapasitet',
      'Omsetter føringer',
    ])
    expect(page.queryByText('Uten hvem')).toBeNull()
    const support = page.getByRole('complementary', { name: 'Porteføljekontoret' })
    expect(within(support).getAllByRole('listitem')).toHaveLength(2)
  })

  it('PS-02: links to pages in ilag from who a level is, its points and the support, without raw HTML', async () => {
    const linked = {
      level1: { title: '[Team Altinn](/organisering/team/11) og **linjen**', points: 'Som [Team Skjemabygger](/organisering/team/7)\n<b>Rå</b>' },
      support: { title: '[Kontoret](/organisering/team/9)', points: '[Folk](/folk)' },
    }
    vi.stubGlobal('fetch', cms({ ...content, model: linked }))

    const page = await render()

    const level = page.getByRole('region', { name: 'Team Altinn og linjen' })
    const href = (element: HTMLElement, name: string) => within(element).getByRole('link', { name }).getAttribute('href')
    expect(href(level, 'Team Altinn')).toBe('/organisering/team/11')
    expect(href(level, 'Team Skjemabygger')).toBe('/organisering/team/7')
    expect(within(level).getByText('<b>Rå</b>')).toBeTruthy()
    const support = page.getByRole('complementary', { name: 'Kontoret' })
    expect(href(support, 'Kontoret')).toBe('/organisering/team/9')
    expect(href(support, 'Folk')).toBe('/folk')
  })

  it('PS-02: leaves out the model when no level has a title', async () => {
    vi.stubGlobal('fetch', cms({ ...content, model: { level1: { title: ' ' }, support: model.support } }))

    const page = await render()

    expect(page.queryByRole('region', { name: 'Modell for porteføljestyring' })).toBeNull()
    expect(page.queryByRole('complementary', { name: 'Porteføljekontoret' })).toBeNull()
  })

  it('says so when nothing is published yet', async () => {
    vi.stubGlobal('fetch', cms({}))

    const page = await render()

    expect(page.getByText('Innholdet om porteføljestyring er ikke klart ennå.')).toBeTruthy()
    expect(page.queryByText(/Sist oppdatert/)).toBeNull()
  })
})
