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

// The pages with an intro from the global «Sidetekster», and its field there.
const pages = [
  { title: 'Prinsipper', Page: Prinsipper, key: 'principles' },
  { title: 'Teamoversikt', Page: Team, key: 'teams' },
  { title: 'Teamtyper', Page: Teamtyper, key: 'teamTypes' },
  { title: 'Linjeorganisasjon', Page: Linjeorganisasjon, key: 'units' },
  { title: 'Roller', Page: Roller, key: 'roles' },
  { title: 'Folk', Page: Folk, key: 'people' },
  { title: 'Verktøykasse', Page: Verktoykasse, key: 'tools' },
  { title: 'Begreper', Page: Begreper, key: 'concepts' },
  { title: 'Veiviser for arbeidsform', Page: Veiviser, key: 'wizard' },
]

const render = async (Page: (typeof pages)[number]['Page']) => {
  const container = await AstroContainer.create()
  return parse(
    await container.renderToString(Page, { request: new Request('http://localhost/', { headers: { cookie } }) }),
  )
}

const isPageTexts = (url: string) => new URL(url).pathname === '/api/globals/sidetekster'

// Every page has a different intro, so a page that shows another's fails.
const intros = Object.fromEntries(pages.map(({ key }) => [key, { intro: `Innledning for ${key}` }]))

const cms = (texts: unknown) =>
  vi.fn(async (url: string, _init?: RequestInit) => json(isPageTexts(url) ? texts : { docs: [] }))

describe.each(pages)('NF-06: the intro on $title', ({ title, Page, key }) => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('comes from the CMS, as the visitor', async () => {
    const fetchMock = cms(intros)
    vi.stubGlobal('fetch', fetchMock)

    const page = await render(Page)

    expect(page.getByRole('heading', { level: 1, name: title })).toBeTruthy()
    expect(page.getByText(`Innledning for ${key}`)).toBeTruthy()
    const [, init] = fetchMock.mock.calls.find(([url]) => isPageTexts(url))!
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('is left out when it is empty', async () => {
    vi.stubGlobal('fetch', cms({ ...intros, [key]: { intro: null } }))

    const page = await render(Page)

    const heading = page.getByRole('heading', { level: 1, name: title })
    expect(heading.nextElementSibling).toBeNull()
  })
})
