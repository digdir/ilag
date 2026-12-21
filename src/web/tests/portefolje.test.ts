import { experimental_AstroContainer as AstroContainer } from 'astro/container'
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

  it('says so when nothing is published yet', async () => {
    vi.stubGlobal('fetch', cms({}))

    const page = await render()

    expect(page.getByText('Innholdet om porteføljestyring er ikke klart ennå.')).toBeTruthy()
    expect(page.queryByText(/Sist oppdatert/)).toBeNull()
  })
})
