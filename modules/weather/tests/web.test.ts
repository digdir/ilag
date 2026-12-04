import { within } from '@testing-library/dom'
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The core's test setup: its module registry, front page panel and
// middleware, with the weather module in it.
import ModulePanel from '../../../src/web/src/components/forside/ModulePanel.astro'
import { isOffModulePath, panelsIn } from '../../../src/web/src/modules'
import { parse } from '../../../src/web/tests/dom'
import { clearCache } from '../lib/met'
import CompactPanel from '../web/CompactPanel.astro'
import { metResponse } from './met.test'

// The weather module in the frontend (ADR-0012, points 14 to 16 and 20).
// Run by the frontend's tests. EXPERIMENT for ADR-0012.

const cookie = 'payload-token=visitor-token'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, statusText: status === 200 ? 'OK' : 'Error', headers: { Expires: new Date(Date.now() + 60_000).toUTCString() } })

// The offices in the core, where they are. TRD has no coordinates, so it has no weather.
const locations = [
  { code: 'LEIK', name: 'Leikanger', latitude: 61.1833, longitude: 6.85 },
  { code: 'OSLO', name: 'Oslo', latitude: 59.9127, longitude: 10.7461 },
  { code: 'TRD', name: 'Trondheim', latitude: null, longitude: null },
]

const fetchWith = (met: () => Response, locationCode: string | null = null) =>
  vi.fn(async (url: string) => {
    if (url.includes('/api/contract/v1/visitor')) return json({ signedIn: true, admin: false, locationCode })
    if (url.includes('/api/contract/v1/locations')) return json({ docs: locations })
    if (url.startsWith('https://api.met.no/')) return met()
    return json({ error: 'unexpected' }, 500)
  })

const render = async (Component: Parameters<AstroContainer['renderToString']>[0], props = {}) => {
  const container = await AstroContainer.create()
  return container.renderToString(Component, { props, request: new Request('http://localhost/', { headers: { cookie } }) })
}

const getActive = ({ getAllByRole }: ReturnType<typeof parse>) =>
  getAllByRole('group', { name: /\d av \d/ })
    .find((s) => s.hasAttribute('data-active'))
    ?.getAttribute('aria-label')

describe('The weather panel', () => {
  beforeEach(() => clearCache())
  afterEach(() => vi.unstubAllGlobals())

  it('shows the weather now at each office the core has, one at a time, as the visitor', async () => {
    // The time the test forecast is made for.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-02T09:30:00Z'))
    const fetchMock = fetchWith(() => json(metResponse))
    vi.stubGlobal('fetch', fetchMock)

    const { getByRole, getAllByRole } = parse(await render(CompactPanel))
    vi.useRealTimers()

    // One office at a time, in a carousel.
    expect(getByRole('group', { name: 'Været i digdir' }).getAttribute('aria-roledescription')).toBe('karusell')
    const slides = getAllByRole('group', { name: /\d av \d/ })
    expect(slides.map((s) => s.getAttribute('aria-label'))).toEqual(['Leikanger, 1 av 2', 'Oslo, 2 av 2'])
    expect(slides[0].hasAttribute('data-active')).toBe(true)
    expect(slides[1].hasAttribute('data-active')).toBe(false)
    const text = (selector: string, root: Element = slides[0]) => root.querySelector(selector)?.textContent?.trim()
    expect(text('.name')).toBe('Leikanger')
    expect(text('.temperature')).toBe('-2°')
    expect(text('.description')).toBe('Skyet')
    // The next three days, with the weather in words beside each icon.
    const days = within(slides[0]).getAllByRole('listitem')
    expect(days.map((d) => [text('.day', d), text('.visually-hidden', d), text('.range', d)?.replace(/\s+/g, ' ')])).toEqual([
      ['tor', 'Lettskyet,', '-3° til -6°'],
      ['fre', 'Regnbyger og torden,', '1° til 1°'],
      ['lør', 'Regn,', '2° til 2°'],
    ])
    for (const icon of slides[0].querySelectorAll('svg')) expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(getByRole('button', { name: 'Vis Oslo', hidden: true })).toBeTruthy()
    for (const [url, init] of fetchMock.mock.calls as unknown as [string, RequestInit][])
      if (url.includes('/api/')) expect(new Headers(init.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it("starts at the visitor's own office", async () => {
    vi.stubGlobal('fetch', fetchWith(() => json(metResponse), 'OSLO'))

    const { getAllByRole, getByRole } = parse(await render(CompactPanel))

    const slides = getAllByRole('group', { name: /\d av \d/ })
    expect(slides.map((s) => s.hasAttribute('data-active'))).toEqual([false, true])
    expect(getByRole('button', { name: 'Vis Oslo', hidden: true }).getAttribute('aria-current')).toBe('true')
    expect(getByRole('button', { name: 'Vis Leikanger', hidden: true }).hasAttribute('aria-current')).toBe(false)
  })

  it('starts at the first office when the visitor has none, or it can not be read', async () => {
    vi.stubGlobal('fetch', fetchWith(() => json(metResponse), 'TRD'))
    const withoutWeather = getActive(parse(await render(CompactPanel)))
    vi.stubGlobal('fetch', fetchWith(() => json(metResponse), null))
    const withoutOffice = getActive(parse(await render(CompactPanel)))

    expect([withoutWeather, withoutOffice]).toEqual(['Leikanger, 1 av 2', 'Leikanger, 1 av 2'])
  })

  it('says so in one line, without failing, when the core can not be read', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({}, 500)))

    const { queryByRole, getByText } = parse(await render(CompactPanel))

    expect(getByText('Været er ikke tilgjengelig akkurat nå.')).toBeTruthy()
    expect(queryByRole('group')).toBeNull()
  })

  it('says an office has no weather when MET does not answer', async () => {
    vi.stubGlobal('fetch', fetchWith(() => json({}, 503)))

    const html = await render(CompactPanel)

    expect(html.match(/Ikke tilgjengelig/g)).toHaveLength(2)
  })
})

describe('Turning the weather module on and off', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('puts its panel beside «Mine team», with no card, named from the manifest, while on', async () => {
    vi.stubEnv('ILAG_MODULES', 'weather')
    vi.stubGlobal('fetch', fetchWith(() => json(metResponse)))

    expect(panelsIn('frontCompact').map((p) => p.id)).toEqual(['weather'])
    expect(panelsIn('front')).toEqual([])
    const { getByRole, queryByRole } = parse(await render(ModulePanel, { module: 'weather', placement: 'frontCompact' }))
    expect(getByRole('region', { name: 'Været i digdir' })).toBeTruthy()
    expect(queryByRole('heading')).toBeNull()
    // The panel is in one placement only.
    expect((await render(ModulePanel, { module: 'weather', placement: 'front' })).trim()).toBe('')
    expect(isOffModulePath('/vaer')).toBe(false)
    vi.unstubAllGlobals()
  })

  it('leaves out its panel and answers 404 on its pages while off', async () => {
    vi.stubEnv('ILAG_MODULES', '')

    expect(panelsIn('frontCompact')).toEqual([])
    expect((await render(ModulePanel, { module: 'weather', placement: 'frontCompact' })).trim()).toBe('')
    expect(isOffModulePath('/vaer')).toBe(true)
    expect(isOffModulePath('/vaer/')).toBe(true)
    expect(isOffModulePath('/vaerhaner')).toBe(false)
  })
})
