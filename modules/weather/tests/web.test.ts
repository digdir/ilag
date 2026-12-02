import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The core's test setup: its module registry, front page panel and
// middleware, with the weather module in it.
import ModulePanel from '../../../src/web/src/components/forside/ModulePanel.astro'
import { frontPanels, isOffModulePath } from '../../../src/web/src/modules'
import { parse } from '../../../src/web/tests/dom'
import { clearCache } from '../lib/met'
import FrontPanel from '../web/FrontPanel.astro'
import { metResponse } from './met.test'

// The weather module in the frontend (ADR-0012, points 14 to 16 and 20).
// Run by the frontend's tests. EXPERIMENT for ADR-0012.

const cookie = 'payload-token=visitor-token'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, statusText: status === 200 ? 'OK' : 'Error', headers: { Expires: new Date(Date.now() + 60_000).toUTCString() } })

const core = {
  locations: [
    { code: 'LEIK', name: 'Leikanger' },
    { code: 'OSLO', name: 'Oslo' },
    { code: 'TRD', name: 'Trondheim' },
  ],
  // TRD has no place, and GONE is no longer an office in the core.
  places: [
    { locationCode: 'OSLO', latitude: 59.9127, longitude: 10.7461 },
    { locationCode: 'LEIK', latitude: 61.1833, longitude: 6.85 },
    { locationCode: 'GONE', latitude: 63, longitude: 10 },
  ],
}

const fetchWith = (met: () => Response) =>
  vi.fn(async (url: string) => {
    if (url.includes('/api/contract/v1/locations')) return json({ docs: core.locations })
    if (url.includes('/api/vaer-lokasjoner')) return json({ docs: core.places })
    if (url.startsWith('https://api.met.no/')) return met()
    return json({ error: 'unexpected' }, 500)
  })

const render = async (Component: Parameters<AstroContainer['renderToString']>[0], props = {}) => {
  const container = await AstroContainer.create()
  return container.renderToString(Component, { props, request: new Request('http://localhost/', { headers: { cookie } }) })
}

describe('The weather panel', () => {
  beforeEach(() => clearCache())
  afterEach(() => vi.unstubAllGlobals())

  it('shows the weather now at each office the core has, by its name, as the visitor', async () => {
    const fetchMock = fetchWith(() => json(metResponse))
    vi.stubGlobal('fetch', fetchMock)

    const { getAllByRole } = parse(await render(FrontPanel))

    expect(getAllByRole('listitem').map((li) => li.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Leikanger Skyet, -2 °C',
      'Oslo Skyet, -2 °C',
    ])
    for (const [url, init] of fetchMock.mock.calls as unknown as [string, RequestInit][])
      if (url.includes('/api/')) expect(new Headers(init.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('says so in one row, without failing, when the core can not be read', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({}, 500)))

    const { getAllByRole } = parse(await render(FrontPanel))

    expect(getAllByRole('listitem').map((li) => li.textContent?.trim())).toEqual(['Været er ikke tilgjengelig akkurat nå.'])
  })

  it('says an office has no weather when MET does not answer', async () => {
    vi.stubGlobal('fetch', fetchWith(() => json({}, 503)))

    const html = await render(FrontPanel)

    expect(html.match(/Ikke tilgjengelig/g)).toHaveLength(2)
  })
})

describe('Turning the weather module on and off', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('puts its panel on the front page, in a card the core draws from the manifest, while on', async () => {
    vi.stubEnv('ILAG_MODULES', 'weather')
    vi.stubGlobal('fetch', fetchWith(() => json(metResponse)))

    expect(frontPanels().map((p) => p.id)).toEqual(['weather'])
    const { getByRole } = parse(await render(ModulePanel, { module: 'weather' }))
    expect(getByRole('heading', { name: 'Været på kontorene' })).toBeTruthy()
    expect(getByRole('link', { name: 'De neste dagene' }).getAttribute('href')).toBe('/vaer')
    expect(isOffModulePath('/vaer')).toBe(false)
    vi.unstubAllGlobals()
  })

  it('leaves out its panel and answers 404 on its pages while off', async () => {
    vi.stubEnv('ILAG_MODULES', '')

    expect(frontPanels()).toEqual([])
    expect((await render(ModulePanel, { module: 'weather' })).trim()).toBe('')
    expect(isOffModulePath('/vaer')).toBe(true)
    expect(isOffModulePath('/vaer/')).toBe(true)
    expect(isOffModulePath('/vaerhaner')).toBe(false)
  })
})
