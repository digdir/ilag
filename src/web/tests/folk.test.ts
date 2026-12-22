import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Folk from '../src/pages/folk/index.astro'
import { cookie, json } from './teams'

const render = async () => {
  const container = await AstroContainer.create()
  return container.renderToString(Folk, {
    request: new Request('http://localhost/folk', { headers: { cookie } }),
  })
}

const membership = (id: number, team: { id: number; name: string; active: boolean }) => ({
  id,
  team,
})

const people = [
  {
    id: 1,
    fullName: 'Åse Ødegård',
    title: 'Utvikler',
    units: [{ id: 4, name: 'FEL – Backend' }],
    teams: {
      docs: [
        membership(1, { id: 9, name: 'Team Innlogging', active: true }),
        membership(2, { id: 10, name: 'Team Nedlagt', active: false }),
      ],
    },
  },
  {
    id: 2,
    fullName: 'Ingrid Berg',
    title: 'Direktør',
    units: [{ id: 1, name: 'Digitaliseringsdirektoratet' }],
    teams: { docs: [] },
  },
  {
    id: 3,
    fullName: 'Emma Kristiansen',
    title: null,
    units: [],
    teams: { docs: [] },
  },
]

const cms = (found: unknown[]) =>
  vi.fn(async (_url: string, _init?: RequestInit) => json({ docs: found }))

describe('Folk', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('FO-01: asks the CMS for the active people, as the visitor', async () => {
    const fetchMock = cms([])
    vi.stubGlobal('fetch', fetchMock)

    await render()

    const [url, init] = fetchMock.mock.calls.find(([url]) => url.includes('/api/personer?'))!
    const { searchParams } = new URL(url)
    expect(searchParams.get('where[active][equals]')).toBe('true')
    expect(searchParams.get('depth')).toBe('2')
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('FO-01: lists everyone by name in Norwegian order, with their title and avatar', async () => {
    vi.stubGlobal('fetch', cms(people))

    const html = await render()

    expect(html).toContain('3 personer')
    expect(html).toMatch(/<th scope="col"[^>]*>Navn og rolle<\/th>/)
    expect(html).toMatch(/<caption class="ds-sr-only"[^>]*>Ansatte i Digdir<\/caption>/)
    const names = [...html.matchAll(/href="\/folk\/\d+"[^>]*>\s*([^<]*?)\s*</g)].map((m) => m[1])
    expect(names).toEqual(['Emma Kristiansen', 'Ingrid Berg', 'Åse Ødegård'])
    expect(html).toContain('Utvikler')
    expect(html).toMatch(/class="ds-avatar"[^>]*>ÅØ</)
  })

  it('FO-02: links each name to the person\'s page', async () => {
    vi.stubGlobal('fetch', cms(people))

    const html = await render()

    expect(html).toMatch(/href="\/folk\/1"[^>]*>\s*Åse Ødegård/)
    expect(html).toMatch(/href="\/folk\/3"[^>]*>\s*Emma Kristiansen/)
  })

  it('FO-02: links to the unit, and says when there is none', async () => {
    vi.stubGlobal('fetch', cms(people))

    const html = await render()

    expect(html).toMatch(/href="\/organisering\/linjeorganisasjon\/4"[^>]*>\s*FEL – Backend/)
    expect(html).toMatch(/href="\/organisering\/linjeorganisasjon\/1"[^>]*>\s*Digitaliseringsdirektoratet/)
    expect(html).toContain('Ikke registrert')
  })

  it('FO-02: links to the active teams only, and says when there are none', async () => {
    vi.stubGlobal('fetch', cms(people))

    const html = await render()

    expect(html).toMatch(/href="\/organisering\/team\/9"[^>]*>\s*Team Innlogging/)
    expect(html).not.toContain('Team Nedlagt')
    expect(html).toContain('Ingen team')
  })

  it('FO-03: has a search, and marks each person with their name, title, units and teams', async () => {
    vi.stubGlobal('fetch', cms(people))

    const html = await render()

    expect(html).toMatch(/<label[^>]*for="folk-search"[^>]*>Søk etter person<\/label>/)
    expect(html).toContain('placeholder="Navn, rolle, enhet eller team"')
    expect(html).toContain('data-list="folk"')
    expect(html).toMatch(/<table[^>]*id="folk"/)
    expect(html).toContain('data-search="åse ødegård utvikler fel – backend team innlogging"')
    expect(html).toMatch(/data-filter-count[^>]*>\s*\d+ personer/)
    expect(html).not.toContain('type="radio"')
    expect(html).toMatch(/id="folk-tom" hidden[^>]*>\s*Ingen treff\./)
  })

  it('labels the line and the teams in each row, for the narrow layout without column headings', async () => {
    vi.stubGlobal('fetch', cms(people))

    const html = await render()

    expect(html).toMatch(/class="cell-label"[^>]*aria-hidden="true"[^>]*>Linje</)
    expect(html).toMatch(/class="cell-label"[^>]*aria-hidden="true"[^>]*>Team</)
  })

  it('AL-01: shows no allocation', async () => {
    vi.stubGlobal('fetch', cms(people))

    const html = await render()

    expect(html).not.toMatch(/allokering/i)
  })

  it('says so when there are no people', async () => {
    vi.stubGlobal('fetch', cms([]))

    expect(await render()).toContain('Ingen ansatte er registrert ennå.')
  })
})
