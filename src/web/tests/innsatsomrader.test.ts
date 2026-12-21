import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { within } from '@testing-library/dom'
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
  text: 'Vi samler **kreftene**.\n\n## Hvem leder\n\nEn områdeansvarlig.',
  areas: [
    { id: 'a', name: 'Innlogging', purpose: 'Alle skal kunne logge inn.', goals: '- Færre avbrudd\n- Færre henvendelser' },
    { id: 'b', name: 'Datadeling', purpose: null, goals: null },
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

  it('IO-07: shows the text with its headings', async () => {
    vi.stubGlobal('fetch', cms(content))

    const page = await render()

    expect(page.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Innsatsområder'])
    expect(page.getByRole('heading', { level: 2, name: 'Hvem leder' })).toBeTruthy()
    expect(page.getByText('kreftene').tagName).toBe('STRONG')
    expect(page.getByText('Sist oppdatert 16. desember 2026')).toBeTruthy()
  })

  it('IO-01: shows the areas in a table with their purpose and goals', async () => {
    vi.stubGlobal('fetch', cms(content))

    const page = await render()

    expect(page.getByRole('table', { name: 'Digdirs innsatsområder' })).toBeTruthy()
    expect(page.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Innsatsområde', 'Formål', 'Mål'])
    expect(page.getAllByRole('rowheader').map((th) => th.textContent)).toEqual(['Innlogging', 'Datadeling'])
    const [, first, second] = page.getAllByRole('row')
    expect(first.textContent).toContain('Alle skal kunne logge inn.')
    expect([...first.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['Færre avbrudd', 'Færre henvendelser'])
    expect(second.textContent?.match(/Ikke registrert ennå/g)).toHaveLength(2)
  })

  it('says so when no areas are registered', async () => {
    vi.stubGlobal('fetch', cms({ ...content, areas: [] }))

    const page = await render()

    expect(page.getByText('En områdeansvarlig.')).toBeTruthy()
    expect(page.getByText('Ingen innsatsområder er registrert ennå.')).toBeTruthy()
    expect(page.queryByRole('table')).toBeNull()
  })

  it('shows the figure of how an innsatsområde works after the introduction, before the text\'s first heading', async () => {
    vi.stubGlobal('fetch', cms(content))

    const page = await render()

    const figure = page.getByRole('figure', { name: 'Slik jobber vi i et innsatsområde' })
    // 4 is DOCUMENT_POSITION_FOLLOWING; the test environment has no `Node`.
    const intro = page.getByText('kreftene')
    const heading = page.getByRole('heading', { name: 'Hvem leder' })
    expect(intro.compareDocumentPosition(figure) & 4).toBeTruthy()
    expect(figure.compareDocumentPosition(heading) & 4).toBeTruthy()
    const roles = within(figure).getByRole('list', { name: 'Roller' })
    expect([...roles.querySelectorAll('strong')].map((s) => s.textContent)).toEqual([
      'Områdeansvarlig',
      'Linjen og teameiere',
      'Teamledere og teammedlemmer',
    ])
    const teams = within(figure).getByRole('list', { name: 'Team i innsatsområdet' })
    expect(within(teams).getAllByRole('listitem')[0].textContent).toContain(
      'to fra divisjon 1, én fra divisjon 2 og én fra divisjon 3',
    )
  })

  it('shows the figure after a text without headings, and also when nothing is registered', async () => {
    vi.stubGlobal('fetch', cms({ ...content, text: 'Bare en innledning.' }))
    const withIntro = await render()
    const figure = withIntro.getByRole('figure', { name: 'Slik jobber vi i et innsatsområde' })
    expect(withIntro.getByText('Bare en innledning.').compareDocumentPosition(figure) & 4).toBeTruthy()


    vi.stubGlobal('fetch', cms({ id: 1, text: null, areas: [], updatedAt: null }))
    const page = await render()

    expect(page.getByRole('figure', { name: 'Slik jobber vi i et innsatsområde' })).toBeTruthy()
  })
})
