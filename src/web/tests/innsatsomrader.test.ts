import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Innsatsomrader from '../src/pages/organisering/innsatsomrader/index.astro'
import { parse } from './dom'
import { cookie, json } from './teams'

const render = async () => {
  const container = await AstroContainer.create()
  return parse(
    await container.renderToString(Innsatsomrader, {
      request: new Request('http://localhost/organisering/innsatsomrader', { headers: { cookie } }),
    }),
  )
}

const content = {
  id: 1,
  intro: 'Et innsatsområde samler kreftene.',
  text: 'Vi samler **kreftene**.\n\n## Hvem leder\n\nEn områdeansvarlig.',
  areas: [
    { id: 'a', name: 'Innlogging', purpose: 'Alle skal kunne logge inn.', goals: '- Færre avbrudd\n- Færre henvendelser', responsible: { id: 7, fullName: 'Kari Nordmann', active: true } },
    { id: 'b', name: 'Datadeling', purpose: null, goals: null, responsible: null },
  ],
  updatedAt: '2026-12-16T10:00:00.000Z',
}

// The global; the page's entry in Sider (NF-15) is empty.
const cms = (global: unknown) =>
  vi.fn(async (url: string, _init?: RequestInit) => json(url.includes('/api/globals/') ? global : { docs: [] }))

describe('the innsatsområder page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks the CMS for the global as the visitor', async () => {
    const fetchMock = cms(content)
    vi.stubGlobal('fetch', fetchMock)

    await render()

    const [url, init] = fetchMock.mock.calls.find(([url]) => url.includes('/api/globals/'))!
    expect(new URL(url).pathname).toBe('/api/globals/innsatsomrader')
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('IO-07: says that the content is work in progress', async () => {
    vi.stubGlobal('fetch', cms(content))

    const page = await render()

    expect(page.getByText('Under arbeid')).toBeTruthy()
  })

  it('IO-07: shows the text with its headings', async () => {
    vi.stubGlobal('fetch', cms(content))

    const page = await render()

    expect(page.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Innsatsområder'])
    expect(page.getByRole('heading', { level: 2, name: 'Hvem leder' })).toBeTruthy()
    expect(page.getByText('kreftene').tagName).toBe('STRONG')
    expect(page.getByText('Sist oppdatert 16. desember 2026')).toBeTruthy()
  })

  it('IO-01: shows the areas in a table with their purpose, goals and områdeansvarlig', async () => {
    vi.stubGlobal('fetch', cms(content))

    const page = await render()

    expect(page.getByRole('table', { name: 'Digdirs innsatsområder' })).toBeTruthy()
    expect(page.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Innsatsområde', 'Formål', 'Mål', 'Områdeansvarlig'])
    expect(page.getAllByRole('rowheader').map((th) => th.textContent)).toEqual(['Innlogging', 'Datadeling'])
    const [, first, second] = page.getAllByRole('row')
    expect(first.textContent).toContain('Alle skal kunne logge inn.')
    expect([...first.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['Færre avbrudd', 'Færre henvendelser'])
    expect(second.textContent?.match(/Ikke registrert ennå/g)).toHaveLength(3)
    expect(page.getByRole('link', { name: 'Kari Nordmann' }).getAttribute('href')).toBe('/folk/7')
  })

  it('IO-01: shows no områdeansvarlig who has left', async () => {
    const [area] = content.areas
    const left = { ...area, responsible: { id: 7, fullName: 'Kari Nordmann', active: false } }
    vi.stubGlobal('fetch', cms({ ...content, areas: [left] }))

    const page = await render()

    expect(page.queryByText('Kari Nordmann')).toBeNull()
    expect(page.getByText('Ikke registrert ennå')).toBeTruthy()
  })

  it('says so when no areas are registered', async () => {
    vi.stubGlobal('fetch', cms({ ...content, areas: [] }))

    const page = await render()

    expect(page.getByText('En områdeansvarlig.')).toBeTruthy()
    expect(page.getByText('Ingen innsatsområder er registrert ennå.')).toBeTruthy()
    expect(page.queryByRole('table')).toBeNull()
  })

  it('IO-07: shows the figure between the two texts', async () => {
    vi.stubGlobal('fetch', cms({ ...content, textBeforeFigure: '## Hva er et innsatsområde?\n\nEt felles løft.' }))

    const page = await render()

    const figure = page.getByRole('img', { name: /^Slik jobber vi i et innsatsområde/ })
    expect(figure.getAttribute('alt')).toContain('Områdeansvarlig setter retning for nyutviklingsarbeid')
    expect(figure.closest('a')).toBeNull()
    expect(page.getByRole('heading', { level: 2, name: 'Hva er et innsatsområde?' })).toBeTruthy()
    // 4 is DOCUMENT_POSITION_FOLLOWING; the test environment has no `Node`.
    expect(page.getByText('Et felles løft.').compareDocumentPosition(figure) & 4).toBeTruthy()
    expect(figure.compareDocumentPosition(page.getByRole('heading', { name: 'Hvem leder' })) & 4).toBeTruthy()
  })

  it('shows the figure also when nothing is registered', async () => {
    vi.stubGlobal('fetch', cms({ id: 1, intro: null, text: null, areas: [], updatedAt: null }))
    const page = await render()
    expect(page.getByRole('img', { name: /^Slik jobber vi/ })).toBeTruthy()
  })
})
