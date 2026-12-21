import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import SiteFooter from '../src/components/SiteFooter.astro'
import Personvern from '../src/pages/personvernerklaering.astro'
import Tilgjengelighet from '../src/pages/tilgjengelighetserklaering.astro'
import { parse } from './dom'
import { cookie, json } from './teams'

const content = {
  id: 1,
  text: 'Vi lagrer **navn**.\n\n## Kontakt\n\nSkriv til oss.',
  updatedAt: '2026-12-17T10:00:00.000Z',
}

// The global; the page's entry in Sider (NF-15) is empty.
const cms = (global: unknown) =>
  vi.fn(async (url: string, _init?: RequestInit) => json(url.includes('/api/globals/') ? global : { docs: [] }))

describe.each([
  { title: 'Personvernerklæring', slug: 'personvernerklaering', component: Personvern },
  { title: 'Tilgjengelighetserklæring', slug: 'tilgjengelighetserklaering', component: Tilgjengelighet },
])('NF-14: $title', ({ title, slug, component }) => {
  const render = async () => {
    const container = await AstroContainer.create()
    return parse(
      await container.renderToString(component, {
        request: new Request(`http://localhost/${slug}`, { headers: { cookie } }),
      }),
    )
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks the CMS for the global as the visitor', async () => {
    const fetchMock = cms(content)
    vi.stubGlobal('fetch', fetchMock)

    await render()

    const [url, init] = fetchMock.mock.calls.find(([url]) => url.includes('/api/globals/'))!
    expect(new URL(url).pathname).toBe(`/api/globals/${slug}`)
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('shows the text with its headings, and when it was last updated', async () => {
    vi.stubGlobal('fetch', cms(content))

    const page = await render()

    expect(page.getByRole('heading', { level: 1 }).textContent).toBe(title)
    expect(page.getByRole('heading', { level: 2, name: 'Kontakt' })).toBeTruthy()
    expect(page.getByText('Sist oppdatert 17. desember 2026')).toBeTruthy()
  })

  it('says so when nothing is published yet', async () => {
    vi.stubGlobal('fetch', cms({}))

    const page = await render()

    expect(page.getByText(`${title}en er ikke klar ennå.`)).toBeTruthy()
    expect(page.queryByText(/Sist oppdatert/)).toBeNull()
  })

  it('is linked from the footer for those logged in', async () => {
    const container = await AstroContainer.create()
    const footer = async (signedIn: boolean) =>
      parse(
        await container.renderToString(SiteFooter, {
          props: { signedIn, url: new URL('http://localhost/'), title: 'ilag' },
        }),
      )

    expect((await footer(true)).getByRole('link', { name: title }).getAttribute('href')).toBe(`/${slug}`)
    expect((await footer(false)).queryByRole('link', { name: title })).toBeNull()
  })
})
