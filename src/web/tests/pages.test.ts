import { within } from '@testing-library/dom'
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Folk from '../src/pages/folk/index.astro'
import Linjeorganisasjon from '../src/pages/organisering/linjeorganisasjon/index.astro'
import Roller from '../src/pages/organisering/roller/index.astro'
import Team from '../src/pages/organisering/team/index.astro'
import Teamtyper from '../src/pages/organisering/teamtyper/index.astro'
import Prinsipper from '../src/pages/styring/prinsipper/index.astro'
import Begreper from '../src/pages/verktoy/begreper/index.astro'
import Veiviser from '../src/pages/verktoy/veiviser/index.astro'
import Verktoykasse from '../src/pages/verktoy/verktoykasse/index.astro'
import { parse } from './dom'
import { cookie, json } from './teams'

// The pages with an intro in their entry in Sider.
const pages = [
  { title: 'Prinsipper', Page: Prinsipper, key: 'prinsipper' },
  { title: 'Teamoversikt', Page: Team, key: 'team' },
  { title: 'Teamtyper', Page: Teamtyper, key: 'teamtyper' },
  { title: 'Linjeorganisasjon', Page: Linjeorganisasjon, key: 'linjeorganisasjon' },
  { title: 'Roller', Page: Roller, key: 'roller' },
  { title: 'Folk', Page: Folk, key: 'folk' },
  { title: 'Verktøykasse', Page: Verktoykasse, key: 'verktoykasse' },
  { title: 'Begreper', Page: Begreper, key: 'begreper' },
  { title: 'Veiviser for arbeidsform', Page: Veiviser, key: 'veiviser' },
]

const render = async (Page: (typeof pages)[number]['Page']) => {
  const container = await AstroContainer.create()
  return parse(
    await container.renderToString(Page, { request: new Request('http://localhost/', { headers: { cookie } }) }),
  )
}

const isPages = (url: string) => new URL(url).pathname === '/api/sider'
const keyAsked = (url: string) => new URL(url).searchParams.get('where[key][equals]')

type Entry = { key: string; intro?: string | null; contentOwner?: unknown }

// Every page has a different intro, so a page that shows another's fails.
const entries: Entry[] = pages.map(({ key }) => ({ key, intro: `Innledning for ${key}` }))

const cms = (docs: Entry[]) =>
  vi.fn(async (url: string, _init?: RequestInit) =>
    json({ docs: isPages(url) ? docs.filter((d) => d.key === keyAsked(url)) : [] }),
  )

const withEntry = (key: string, change: Partial<Entry>) => entries.map((e) => (e.key === key ? { ...e, ...change } : e))

describe.each(pages)('NF-06: the intro on $title', ({ title, Page, key }) => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('comes from the CMS, as the visitor', async () => {
    const fetchMock = cms(entries)
    vi.stubGlobal('fetch', fetchMock)

    const page = await render(Page)

    expect(page.getByRole('heading', { level: 1, name: title })).toBeTruthy()
    expect(page.getByText(`Innledning for ${key}`)).toBeTruthy()
    const [, init] = fetchMock.mock.calls.find(([url]) => isPages(url))!
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('is left out when it is empty, or the page has no entry', async () => {
    for (const docs of [withEntry(key, { intro: null }), entries.filter((e) => e.key !== key)]) {
      vi.stubGlobal('fetch', cms(docs))

      const page = await render(Page)

      const heading = page.getByRole('heading', { level: 1, name: title })
      expect(heading.nextElementSibling).toBeNull()
    }
  })
})

describe('NF-15: the content owner at the end of the page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const owner = { id: 42, fullName: 'Kari Nordmann', active: true }
  const main = async (docs: Entry[]) => {
    vi.stubGlobal('fetch', cms(docs))
    const found = (await render(Prinsipper)).getByRole('main')
    return Object.assign(within(found), { textContent: found.textContent })
  }

  it('is named, with a link to their page', async () => {
    const found = await main(withEntry('prinsipper', { contentOwner: owner }))

    expect(found.getByText('Innholdsansvarlig')).toBeTruthy()
    expect(found.getByRole('link', { name: 'Kari Nordmann' }).getAttribute('href')).toBe('/folk/42')
  })

  it('is left out when the page has none, or they have left', async () => {
    for (const contentOwner of [null, { ...owner, active: false }]) {
      const found = await main(withEntry('prinsipper', { contentOwner }))

      expect(found.textContent).not.toContain('Innholdsansvarlig')
    }
  })
})
