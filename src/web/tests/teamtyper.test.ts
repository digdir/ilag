import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Teamtyper from '../src/pages/organisering/teamtyper/index.astro'
import { parse } from './dom'
import { cookie, json } from './teams'

const types = [
  {
    id: 5,
    name: 'Fagnettverk',
    description: 'Samler folk med felles fagområde.\n\nHar ikke en felles leveranse.',
  },
  { id: 1, name: 'Produktteam', description: 'Varig og helhetlig ansvar for ett eller flere produkter.' },
  { id: 3, name: 'Prosjektteam', description: null },
]

// Active teams with only their type, as the count asks for them.
const teams = [{ teamType: 1 }, { teamType: 1 }, { teamType: 5 }, { teamType: null }]

const cms = ({ teamTypes = types as unknown[] } = {}) =>
  vi.fn(async (input: string, _init?: RequestInit) => {
    const { pathname } = new URL(input)
    if (pathname === '/api/teamtyper') return json({ docs: teamTypes })
    if (pathname === '/api/team') return json({ docs: teams })
    if (pathname === '/api/sider') return json({ docs: [{ key: 'teamtyper', intro: 'Arbeidsformene i Digdir.' }] })
    throw new Error(`Unexpected request: ${input}`)
  })

const render = async () => {
  const container = await AstroContainer.create()
  return parse(
    await container.renderToString(Teamtyper, {
      request: new Request('http://localhost/organisering/teamtyper', { headers: { cookie } }),
    }),
  )
}

describe('team types page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('TK-01: lists every team type as a card linking to its page', async () => {
    vi.stubGlobal('fetch', cms())

    const page = await render()

    expect(page.getByRole('heading', { level: 1, name: 'Teamtyper' })).toBeTruthy()
    // The name is the link; the whole card is clickable.
    const links = page.getAllByRole('heading', { level: 2 }).flatMap((heading) => heading.querySelector('a') ?? [])
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Fagnettverk', '/organisering/teamtyper/5'],
      ['Produktteam', '/organisering/teamtyper/1'],
      ['Prosjektteam', '/organisering/teamtyper/3'],
    ])
  })

  it('TK-01: shows the first paragraph of each description', async () => {
    vi.stubGlobal('fetch', cms())

    const page = await render()

    expect(page.getByText('Samler folk med felles fagområde.')).toBeTruthy()
    expect(page.queryByText('Har ikke en felles leveranse.')).toBeNull()
  })

  it('counts the active teams of each type the visitor can see', async () => {
    const fetchMock = cms()
    vi.stubGlobal('fetch', fetchMock)

    const page = await render()

    expect(page.getByText('2 team i Digdir')).toBeTruthy()
    expect(page.getByText('1 fagnettverk i Digdir')).toBeTruthy()
    expect(page.getByText('Ingen registrert ennå')).toBeTruthy()
    const [url, init] = fetchMock.mock.calls.find(([url]) => new URL(url).pathname === '/api/team')!
    expect(decodeURIComponent(new URL(url).search)).toContain('where[active][equals]=true')
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('TK-03: points to the wizard for those unsure which type fits', async () => {
    vi.stubGlobal('fetch', cms())

    const page = await render()

    expect(page.getByRole('link', { name: 'Start veiviseren' }).getAttribute('href')).toBe('/verktoy/veiviser')
  })

  it('says so when no team types are registered', async () => {
    vi.stubGlobal('fetch', cms({ teamTypes: [] }))

    const page = await render()

    expect(page.getByText('Ingen teamtyper er registrert ennå.')).toBeTruthy()
  })
})
