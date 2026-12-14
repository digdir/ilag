import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Mandat from '../src/pages/organisering/team/[id]/mandat.astro'
import { backLink, trail } from './breadcrumbs'
import { approvedMandate, joined } from './mandates'
import { cookie, json, skjemabygger } from './teams'

const render = async (id: string) => {
  const container = await AstroContainer.create()
  return container.renderToResponse(Mandat, {
    params: { id },
    request: new Request(`http://localhost/organisering/team/${id}/mandat`, { headers: { cookie } }),
  })
}

describe('team mandate page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('TO-04, TO-09, TO-16: shows the whole mandate, read as the visitor, under the team in the breadcrumbs', async () => {
    const mandate = approvedMandate({ expectations: 'Teamet eier skjemaverktøyet.\n\nOg mer som bare står her.' })
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({ ...skjemabygger, mandate: joined(mandate) }))
    vi.stubGlobal('fetch', fetchMock)

    const res = await render('7')
    const html = await res.text()

    expect(res.status).toBe(200)
    expect(new URL(fetchMock.mock.calls[0]![0]).pathname).toBe('/api/team/7')
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get('Authorization')).toBe('JWT visitor-token')
    expect(html).toMatch(/<h1[^>]*>Mandat<\/h1>/)
    expect(html).toContain('Team Skjemabygger · Produktteam')
    expect(html).toMatch(/<span class="ds-tag" data-color="success"[^>]*>\s*Gjeldende/)
    expect(html).toContain('Godkjent 15. september 2026')
    expect(html).toMatch(/<h2[^>]*>\s*Hva skal vi løse\?/)
    expect(html).toContain('<li>Et nytt skjema på under en dag.</li>')
    expect(html).toContain('Og mer som bare står her.')
    expect(html).toMatch(/href="\/organisering\/team\/7"[^>]*>Tilbake til Team Skjemabygger</)
    expect(trail(html)).toEqual([
      ['Team', '/organisering/team'],
      ['Team Skjemabygger', '/organisering/team/7'],
      ['Mandat', '/organisering/team/7/mandat'],
    ])
  })

  it('TO-10: lists the fields that are missing', async () => {
    const incomplete = approvedMandate({ outcomes: null, collaboration: '  ' })
    vi.stubGlobal('fetch', vi.fn(async () => json({ ...skjemabygger, mandate: joined(incomplete) })))

    const html = await (await render('7')).text()

    expect(html).toContain('Mandatet er ikke komplett. Teamet fyller ut resten selv.')
    expect(html).toMatch(/<li[^>]*>Hva skal vi oppnå\?<\/li>\s*<li[^>]*>Hvordan samarbeider vi med andre\?<\/li>/)
  })

  it('says so when the team has no mandate the visitor may see', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ ...skjemabygger, mandate: joined() })))

    expect(await (await render('7')).text()).toContain('Mandat ikke registrert.')
  })

  it('answers 404 when the CMS has no such team', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ errors: [{ message: 'Not Found' }] }, 404)))

    const res = await render('99999')

    expect(res.status).toBe(404)
    const html = await res.text()
    expect(html).toContain('Fant ikke teamet')
    expect(backLink(html)).toEqual(['Team', '/organisering/team'])
  })
})
