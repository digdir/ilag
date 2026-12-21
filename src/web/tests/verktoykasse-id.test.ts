import { within } from '@testing-library/dom'
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Tool from '../src/pages/verktoy/verktoykasse/[id].astro'
import { trail } from './breadcrumbs'
import { parse } from './dom'
import { cookie, json } from './teams'
import { ansvarlig, figma, prosjektmandat } from './tools'

const render = async (id: string) => {
  const container = await AstroContainer.create()
  return container.renderToResponse(Tool, {
    params: { id },
    request: new Request(`http://localhost/verktoy/verktoykasse/${id}`, { headers: { cookie } }),
  })
}

// The page asks for the tool and the teams that use it.
const cms = (tool: unknown, teams: unknown[] = []) =>
  vi.fn(async (url: string, _init?: RequestInit) =>
    json(new URL(url).pathname === '/api/team' ? { docs: teams } : tool),
  )

describe('tool page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('VK-02, VK-03, VK-05: shows the type, the description and the team types, as the visitor', async () => {
    const fetchMock = cms(prosjektmandat)
    vi.stubGlobal('fetch', fetchMock)

    const res = await render('2')
    const html = await res.text()

    const [url, init] = fetchMock.mock.calls[0]!
    expect(new URL(url).pathname).toBe('/api/verktoy/2')
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
    expect(res.status).toBe(200)
    expect(html).toMatch(/<h1[^>]*>\s*Prosjektmandat\s*<\/h1>/)
    const tags = [...html.matchAll(/class="ds-tag[^"]*"[^>]*>([^<]+)</g)].map((m) => m[1])
    // The team types by name.
    expect(tags).toEqual(['Mal', 'Produktteam', 'Prosjektteam'])
    // In the info colour, like team types everywhere else.
    const colours = [...html.matchAll(/class="ds-tag[^"]*" data-color="(\w+)"/g)].map((m) => m[1])
    expect(colours).toEqual(['info', 'info', 'info'])
    // The team types link to their pages.
    expect(html).toMatch(/<a class="ds-tag"[^>]*href="\/organisering\/teamtyper\/1"[^>]*>\s*Produktteam/)
    expect(html).toContain('Beskriver formål, mål, rammer og myndighet')
    expect(trail(html)).toEqual([
      ['Verktøykasse', '/verktoy/verktoykasse'],
      ['Prosjektmandat', '/verktoy/verktoykasse/2'],
    ])
  })

  it('puts «Passer for» and «Ressurser og maler» in cards, like the team page', async () => {
    vi.stubGlobal('fetch', cms(prosjektmandat))

    const html = await (await render('2')).text()

    for (const heading of ['Passer for', 'Ressurser og maler']) {
      expect(html).toMatch(new RegExp(`<section class="ds-card"[^>]*>\\s*<h2[^>]*>\\s*${heading}`))
    }
  })

  it('VK-07: links to the resources', async () => {
    vi.stubGlobal('fetch', cms(prosjektmandat))

    const html = await (await render('2')).text()

    expect(html).toMatch(/href="https:\/\/example.org\/mal"[^>]*>\s*Mal for prosjektmandat/)
  })

  it('VK-07, VK-08: lists the links, the tool itself among them, with where each one goes', async () => {
    vi.stubGlobal('fetch', cms({ ...figma, resources: [{ id: 'a', label: 'Åpne Figma', url: 'https://www.figma.com' }] }))

    const html = await (await render('1')).text()

    expect(html).toMatch(/Ressurser og maler<\/h2>/)
    expect(html).toMatch(/href="https:\/\/www.figma.com"[^>]*>\s*Åpne Figma\s*<\/a>\s*<span[^>]*>figma.com</)
    expect(html).not.toContain('Lenke til verktøyet')
  })

  it('VK-05: leaves out «Passer for» when the tool is linked to no team type', async () => {
    vi.stubGlobal('fetch', cms(figma))

    const html = await (await render('1')).text()

    expect(html).not.toContain('Passer for')
    expect(html).not.toContain('Alle teamtyper')
    expect(html).toContain('Ressurser')
  })

  it('says so when the tool has no resources', async () => {
    vi.stubGlobal('fetch', cms(figma))

    expect(await (await render('1')).text()).toContain('Ingen ressurser er lenket opp ennå.')
  })

  it('VK-09: shows who is responsible, linked to their page, where their contact details are', async () => {
    const fetchMock = cms({ ...figma, responsible: ansvarlig })
    vi.stubGlobal('fetch', fetchMock)

    const { getByRole } = parse(await (await render('1')).text())

    const card = within(getByRole('region', { name: 'Ansvarlig' }))
    expect(card.getByRole('link', { name: 'Kari Nordmann' }).getAttribute('href')).toBe('/folk/102')
    // Asks for no more about the person than the page shows.
    const asked = [...new URL(fetchMock.mock.calls[0]![0]).searchParams.keys()].filter((key) => key.startsWith('populate[personer]'))
    expect(asked.sort()).toEqual(['active', 'fullName'].map((field) => `populate[personer][${field}]`))
  })

  it('VK-09: says so when nobody is responsible, or the one who was has left', async () => {
    for (const responsible of [null, { ...ansvarlig, active: false }]) {
      vi.stubGlobal('fetch', cms({ ...figma, responsible }))

      const { getByRole } = parse(await (await render('1')).text())

      const card = within(getByRole('region', { name: 'Ansvarlig' }))
      expect(card.getByText('Ingen ansvarlig er registrert ennå.')).toBeTruthy()
      expect(card.queryByRole('link')).toBeNull()
    }
  })

  it('VK-11: shows the active teams that use the tool as small linked cards', async () => {
    const fetchMock = cms(figma, [
      { id: 9, name: 'Team Skjemabygger', teamType: { id: 1, name: 'Produktteam' } },
      { id: 7, name: 'Innplassering Digdir 2.0', teamType: { id: 3, name: 'Prosjektteam' } },
    ])
    vi.stubGlobal('fetch', fetchMock)

    const { getByRole } = parse(await (await render('1')).text())

    const card = within(getByRole('region', { name: 'Team som har tatt det i bruk' }))
    expect(
      card.getAllByRole('link').map((a) => [a.textContent?.replace(/\s+/g, ' ').trim(), a.getAttribute('href')]),
    ).toEqual([
      ['Innplassering Digdir 2.0', '/organisering/team/7'],
      ['Team Skjemabygger', '/organisering/team/9'],
    ])
    expect(card.getAllByRole('listitem').map((item) => [...item.querySelector('.ds-card')!.children].map((part) => part.textContent?.replace(/\s+/g, ' ').trim()).join(' '))).toEqual([
      'Innplassering Digdir 2.0 Prosjektteam',
      'Team Skjemabygger Produktteam',
    ])
    const [url, init] = fetchMock.mock.calls.find(([url]) => new URL(url).pathname === '/api/team')!
    const { searchParams } = new URL(url)
    expect(searchParams.get('where[active][equals]')).toBe('true')
    expect([...searchParams].find(([key]) => key.startsWith('where[tools][in]'))?.[1]).toBe('1')
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('VK-11: says so when no team uses the tool', async () => {
    vi.stubGlobal('fetch', cms(figma))

    const { getByRole } = parse(await (await render('1')).text())

    const card = within(getByRole('region', { name: 'Team som har tatt det i bruk' }))
    expect(card.getByText('Ingen team har registrert dette verktøyet ennå.')).toBeTruthy()
  })

  it('answers 404 when the CMS has no such tool', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ errors: [{ message: 'Not Found' }] }, 404)))

    const res = await render('99')

    expect(res.status).toBe(404)
    expect(await res.text()).toContain('Fant ikke verktøyet')
  })

  it('answers 404 without asking the CMS when the id is not a number', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const res = await render('figma')

    expect(res.status).toBe(404)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
