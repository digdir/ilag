import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Styringsfundament from '../src/pages/styring/styringsfundament/index.astro'
import { cookie, json, userGroups } from './teams'

const render = async () => {
  const container = await AstroContainer.create()
  return container.renderToString(Styringsfundament, {
    request: new Request('http://localhost/styring/styringsfundament', { headers: { cookie } }),
  })
}

// Every field filled in.
const foundation = {
  id: 1,
  intro: 'Digdirs visjon og mål, samlet på én side.',
  notice: 'MVP under testing i lederlaget.',
  vision: 'ilag for ein enklare digital kvardag',
  mission: 'Vi bidrar til ein samordna digitalisering',
  documents: [
    {
      title: 'Tildelingsbrevet',
      tag: 'Årlig',
      summary: 'Resultatmål og rammer for budsjettåret.',
      details: '- Rapporteringskrav.\n\n[Oppdragsbrev](https://example.com/oppdrag.pdf)',
      files: [
        { id: 3, alt: 'Tildelingsbrev 2026 (PDF)', url: 'http://localhost:3000/api/medier/file/tildelingsbrev.pdf' },
        // A file the visitor may not read comes back as its ID only.
        4,
      ],
    },
  ],
  goals: [
    { title: 'Vi fremmer samordning', summary: 'Leverer fellesløysingar.', details: '- Leverer fellesløysingar.\n\n[Les meir om målet](https://www.digdir.no/mal-1)' },
    { title: 'Vi leder an i bruk av data' },
  ],
  plan: {
    title: 'Virksomhetsplanen',
    text: 'Mål og rammer for virksomheten.\n\n[Virksomhetsplan 2026 (PDF)](https://example.com/vp.pdf)',
    files: [],
  },
  values: [{ name: 'Uredd', text: 'Vi vågar å utfordre.' }],
  audiences: 'Vi jobbar brukerretta.',
  roles: '- Forvaltar av Norges digitale grunnmur',
  footnote: 'Inspirert av kompasset til Mattilsynet.',
  updatedAt: '2026-11-24T23:30:00.000Z',
}

// The page asks for the global and the user groups; Prose asks for the concepts.
const cms = (global: unknown, groups: unknown = userGroups) =>
  vi.fn(async (url: string, _init?: RequestInit) =>
    json(url.includes('/api/globals/') ? global : url.includes('/api/brukergrupper') ? groups : { docs: [] }),
  )

describe('styringsfundament page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('SF-01: asks the CMS for the global as the visitor, with files populated', async () => {
    const fetchMock = cms(foundation)
    vi.stubGlobal('fetch', fetchMock)

    await render()

    const [url, init] = fetchMock.mock.calls.find(([url]) => url.includes('/api/globals/styringsfundament'))!
    expect(new URL(url).searchParams.get('depth')).toBe('1')
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('SF-01: shows every section in the design’s order', async () => {
    vi.stubGlobal('fetch', cms(foundation))

    const html = await render()

    expect(html).toMatch(
      /Styringsfundament[\s\S]*Digdirs visjon og mål[\s\S]*MVP under testing i lederlaget.[\s\S]*Vår visjon[\s\S]*ilag for ein enklare digital kvardag[\s\S]*Vårt samfunnsoppdrag[\s\S]*Vi bidrar til ein samordna[\s\S]*Vis eksterne styrende dokumenter[\s\S]*Tildelingsbrevet[\s\S]*Årlig[\s\S]*Vis mer[\s\S]*Rapporteringskrav[\s\S]*Vårt målbilde[\s\S]*To mål. Åpne et mål for å lese mer.[\s\S]*Vis alle mål[\s\S]*Vi fremmer samordning[\s\S]*Leverer fellesløysingar[\s\S]*Vi leder an i bruk av data[\s\S]*Virksomhetsplanen[\s\S]*Våre verdiar[\s\S]*Uredd[\s\S]*Vi vågar å utfordre[\s\S]*Våre brukarar[\s\S]*Innbyggarar[\s\S]*Næringslivet[\s\S]*Vi jobbar brukerretta[\s\S]*Våre roller[\s\S]*Forvaltar av Norges digitale grunnmur[\s\S]*Inspirert av kompasset[\s\S]*Sist oppdatert/,
    )
    expect(html).not.toContain('ikke registrert')
    // The notice is a warning.
    expect(html).toMatch(/class="ds-alert" data-color="warning"[^>]*>\s*<p[^>]*>MVP under testing i lederlaget.<\/p>/)
    // Each goal opens on its own, with its icon by position and its summary under it;
    // the button that opens them all waits for the script.
    expect(html).toMatch(/<details class="ds-details"[^>]*>\s*<summary[^>]*>\s*<h3[^>]*>Vi fremmer samordning<\/h3>\s*<img[^>]*src="\/styringsfundament\/mal-1.png"/)
    expect(html).toMatch(/<\/details>\s*<p[^>]*class="ds-paragraph summary"[^>]*>Leverer fellesløysingar.<\/p>/)
    expect(html).toMatch(/<button[^>]*class="ds-button toggle-all"[^>]*hidden/)
    // A goal with no sub-goals has nothing to open.
    expect(html).toMatch(/Vi leder an i bruk av data<\/h3>\s*<img[^>]*mal-2.png[^>]*>\s*<\/div>/)
    // The roles as a markdown list; the user groups have a test of their own.
    expect(html).toMatch(/<ul class="ds-list">\s*<li>Forvaltar av Norges digitale grunnmur<\/li>/)
  })

  it('SF-01, TO-14: shows the user groups teams choose from as tags, in their order, above the text', async () => {
    const fetchMock = cms(foundation)
    vi.stubGlobal('fetch', fetchMock)

    const html = await render()

    const [url] = fetchMock.mock.calls.find(([url]) => url.includes('/api/brukergrupper'))!
    expect(new URL(url).searchParams.get('sort')).toBe('_order')
    const section = html.match(/id="brukarar"[\s\S]*?<\/section>/)![0]
    const tags = [...section.matchAll(/<li[^>]*>([^<]+)<\/li>/g)].map((m) => m[1])
    expect(tags).toEqual(['Offentleg sektor', 'Innbyggarar', 'Næringslivet', 'Interne'])
    expect(section.indexOf('Interne')).toBeLessThan(section.indexOf('Vi jobbar brukerretta.'))
  })

  it('SF-01: shows the user groups without a text, and leaves them out when there are none', async () => {
    vi.stubGlobal('fetch', cms({ ...foundation, audiences: null }))
    expect(await render()).toMatch(/Våre brukarar[\s\S]*Offentleg sektor/)

    vi.stubGlobal('fetch', cms({ ...foundation, audiences: null }, { docs: [] }))
    expect(await render()).not.toContain('Våre brukarar')
  })

  it('SF-01: shows when it was last changed, in Norwegian time', async () => {
    vi.stubGlobal('fetch', cms(foundation))

    // The evening of the 24th UTC is the 25th in Norway.
    expect(await render()).toContain('Sist oppdatert 25. november 2026')
  })

  it('SF-01: links to uploaded files in a new tab, leaves out files it can’t read, and renders markdown links', async () => {
    vi.stubGlobal('fetch', cms(foundation))

    const html = await render()

    expect(html).toMatch(/href="http:\/\/localhost:3000\/api\/medier\/file\/tildelingsbrev.pdf" target="_blank"[^>]*>\s*Tildelingsbrev 2026 \(PDF\)/)
    expect(html.match(/api\/medier\/file/g)).toHaveLength(1)
    expect(html).toContain('<a href="https://example.com/vp.pdf" class="ds-link">Virksomhetsplan 2026 (PDF)</a>')
    expect(html).toContain('<a href="https://example.com/oppdrag.pdf" class="ds-link">Oppdragsbrev</a>')
    expect(html).toContain('<a href="https://www.digdir.no/mal-1" class="ds-link">Les meir om målet</a>')
  })

  it('SF-01: has no button to open the goals when none has sub-goals', async () => {
    vi.stubGlobal(
      'fetch',
      cms({ ...foundation, goals: foundation.goals.map(({ title }) => ({ title })) }),
    )

    const html = await render()

    expect(html).toContain('Vi fremmer samordning')
    expect(html).not.toContain('toggle-all')
    expect(html).not.toContain('<details class="ds-details"')
    expect(html).toContain('To mål.')
    expect(html).not.toContain('Åpne et mål')
  })

  it('SF-01: shows no «Vis mer» and no plan when the only files are ones the visitor can’t read', async () => {
    vi.stubGlobal(
      'fetch',
      cms({
        id: 1,
        mission: 'Vi bidrar til ein samordna digitalisering',
        documents: [{ title: 'Tildelingsbrevet', summary: 'Resultatmål og rammer.', files: [4] }],
        goals: [],
        plan: { title: 'Virksomhetsplanen', files: [5] },
        values: [],
      }),
    )

    const html = await render()

    expect(html).toContain('Tildelingsbrevet')
    expect(html).not.toContain('Vis mer')
    expect(html).not.toContain('Virksomhetsplanen')
  })

  it('leaves out sections whose fields are empty', async () => {
    vi.stubGlobal(
      'fetch',
      cms(
        { id: 1, vision: 'ilag for ein enklare digital kvardag', documents: [], goals: [], plan: { title: 'Virksomhetsplanen' }, values: [] },
        { docs: [] },
      ),
    )

    const html = await render()

    expect(html).toContain('Vår visjon')
    expect(html).not.toContain('ds-alert')
    for (const heading of ['Vårt samfunnsoppdrag', 'Vårt målbilde', 'Virksomhetsplanen', 'Våre verdiar', 'Våre brukarar', 'Våre roller']) {
      expect(html).not.toContain(heading)
    }
    expect(html).not.toContain('ikke registrert')
  })

  it('says so when nothing is filled in', async () => {
    vi.stubGlobal('fetch', cms({ id: 1, documents: [], goals: [], plan: { title: 'Virksomhetsplanen' }, values: [] }, { docs: [] }))

    const html = await render()

    expect(html).toContain('Styringsfundamentet er ikke registrert ennå.')
    expect(html).not.toContain('Vår visjon')
  })
})
