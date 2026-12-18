import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Teams from '../src/pages/organisering/team/index.astro'
import { cookie, json, nettverk, skjemabygger, teamTypes } from './teams'

const render = async () => {
  const container = await AstroContainer.create()
  return container.renderToString(Teams, {
    request: new Request('http://localhost/team', { headers: { cookie } }),
  })
}

// The page asks for the teams and the team types.
const cms = (teams: unknown[]) =>
  vi.fn(async (url: string, _init?: RequestInit) =>
    json(new URL(url).pathname === '/api/teamtyper' ? teamTypes : { docs: teams }),
  )

describe('team overview', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('TO-01: asks the CMS for the active teams, as the visitor', async () => {
    const fetchMock = cms([])
    vi.stubGlobal('fetch', fetchMock)

    await render()

    const [url, init] = fetchMock.mock.calls.find(([url]) => url.includes('/api/team?'))!
    const { pathname, searchParams } = new URL(url)
    expect(pathname).toBe('/api/team')
    expect(searchParams.get('where[active][equals]')).toBe('true')
    // The overview shows no mandates, so it doesn't fetch them.
    expect(searchParams.get('joins[mandate]')).toBe('false')
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('TO-01, TO-02: lists each team with its type, linking to the team', async () => {
    vi.stubGlobal('fetch', cms([skjemabygger, nettverk]))

    const html = await render()

    expect(html).toContain('2 team')
    expect(html).toContain('Team Skjemabygger')
    expect(html).toContain('Produktteam')
    expect(html).toContain('Fagnettverk')
    expect(html).toContain('class="ds-tag" data-color="info"')
    expect(html).toContain('href="/organisering/team/7"')
  })

  it('shows the number of members, the team lead and the owner', async () => {
    vi.stubGlobal('fetch', cms([skjemabygger, nettverk]))

    const html = await render()

    expect(html).toContain('3 medlemmer · Emma Kristiansen · Eier: Magnus Johansen')
    expect(html).toContain('Medlemmer ikke registrert')
  })

  it('TO-05: has a search on name and description and a filter per team type, marking each card for it', async () => {
    vi.stubGlobal('fetch', cms([skjemabygger, nettverk]))

    const html = await render()

    expect(html).toMatch(/<label[^>]*for="team-search"[^>]*>Søk etter team<\/label>/)
    expect(html).toContain('data-list="team"')
    expect(html).toContain('data-count-suffix="av typen"')
    expect(html).toContain('Teamtype</legend>')
    expect(html).toMatch(/name="team-type" value="5"[^>]*>\s*Fagnettverk/)
    expect(html).toMatch(/name="team-type" value="1"[^>]*>\s*Produktteam/)
    expect(html).toContain('data-search="team skjemabygger utvikler og forvalter verktøyet for å lage digitale skjema." data-filter-type="1"')
    expect(html).toMatch(/data-filter-count[^>]*>\s*2 team\s*</)
    expect(html).toMatch(/id="team-tom" hidden[^>]*>\s*Ingen team passer søket\./)
  })

  it('TO-15: has a filter per user group, in the styringsfundament\'s order, marking each card for its groups', async () => {
    vi.stubGlobal('fetch', cms([skjemabygger, nettverk]))

    const html = await render()

    expect(html).toContain('Brukergruppe</legend>')
    expect(html).toContain('data-count-suffix="for"')
    const chips = [...html.matchAll(/name="team-brukergruppe" value="([a-z-]+)"[^>]*>\s*([^<]+?)\s*</g)].map((m) => [m[1], m[2]])
    expect(chips).toEqual([
      ['offentleg-sektor', 'Offentleg sektor'],
      ['innbyggarar', 'Innbyggarar'],
      ['naeringslivet', 'Næringslivet'],
      ['frivillig-sektor', 'Frivillig sektor'],
      ['interne', 'Interne'],
    ])
    expect(html).toContain('data-filter-type="1" data-filter-brukergruppe="naeringslivet innbyggarar"')
    expect(html).toContain('data-filter-type="5" data-filter-brukergruppe="interne"')
  })

  it('says so when there are no teams', async () => {
    vi.stubGlobal('fetch', cms([]))

    expect(await render()).toContain('Ingen team er registrert ennå.')
  })
})
