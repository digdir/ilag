import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { within } from '@testing-library/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getChanges } from '../src/lib/changes'
import Index from '../src/pages/index.astro'
import type { Change } from '../src/types/frontPage'
import { concepts, okr } from './concepts'
import { parse } from './dom'
import { cookie, json } from './teams'

// The changes are markdown files (ADR-0011); the tests give the page their own.
vi.mock('../src/lib/changes', () => ({ getChanges: vi.fn() }))

const render = async (locals: App.Locals = {}) => {
  const container = await AstroContainer.create()
  return container.renderToString(Index, {
    locals,
    request: new Request('http://localhost/', { headers: { cookie } }),
  })
}

// Every field filled in.
const frontPage = {
  id: 1,
  eyebrow: 'Rammeverk for team og leveranser',
  title: 'Slik jobber vi sammen i Digdir',
  intro: 'ilag er vår felles måte å jobbe sammen på.',
  image: null,
  entries: [
    {
      id: 'a',
      title: 'Se organisasjonen',
      text: 'Ny i Digdir? Start med organisasjonen.',
      href: '/organisering/linjeorganisasjon',
      icon: 'Buildings3',
    },
    {
      id: 'b',
      title: 'Start veiviseren',
      text: 'Veiviseren tar deg gjennom noen spørsmål.',
      href: '/verktoy/veiviser',
      icon: 'Compass',
    },
  ],
}

// Out of order, and more than are shown.
const changes: Change[] = [
  { id: '2026-10-01-eldst', date: '2026-10-01T00:00:00.000Z', title: 'Den eldste endringen.' },
  { id: '2026-11-24-prinsipper', date: '2026-11-24T00:00:00.000Z', title: 'Prinsippene kan filtreres.', href: '/styring/prinsipper' },
  { id: '2026-11-06-ilag', date: '2026-11-06T00:00:00.000Z', title: 'Saman har byttet navn til ilag.' },
  { id: '2026-11-18-veiviser', date: '2026-11-18T00:00:00.000Z', title: 'Veiviseren er på plass.', href: '/verktoy/veiviser' },
  { id: '2026-11-16-mandat', date: '2026-11-16T00:00:00.000Z', title: 'Team har fått mandat.' },
  { id: '2026-11-20-verktoy', date: '2026-11-20T00:00:00.000Z', title: 'Verktøy på teamtypens side.' },
]

const tools = [
  {
    id: 14,
    name: 'Team Restart',
    toolType: 'metode',
    description: 'En workshop for team som trenger en ny start.',
    createdAt: '2026-11-25T09:00:00.000Z',
  },
  { id: 13, name: 'DevOps', toolType: 'veileder', description: 'Slik jobber vi med drift.', createdAt: '2026-11-20T09:00:00.000Z' },
]

// The visitor's memberships (FS-08), with the team and its type populated,
// out of order and with one inactive team.
const memberships = [
  { id: 1, team: { id: 7, name: 'Team Skjemabygger', active: true, teamType: { id: 2, name: 'Produktteam' } } },
  { id: 2, team: { id: 9, name: 'Gammelt team', active: false, teamType: { id: 2, name: 'Produktteam' } } },
  { id: 3, team: { id: 4, name: 'Arkitekturrådet', active: true, teamType: null } },
]

// The visitor's own unit (FS-08), a section under a department and division.
const directorate = { id: 1, name: 'Digdir', level: 'directorate', active: true, parent: null }
const division = { id: 2, name: 'Fellesløsninger', level: 'division', active: true, parent: directorate }
const department = { id: 3, name: 'Skjema', level: 'department', active: true, parent: division }
const section = { id: 4, name: 'Skjemautvikling', level: 'section', active: true, parent: department }

// The units the visitor leads: a department beside the one above their own.
const led = [{ id: 5, name: 'Analyse', level: 'department', active: true, parent: division }]

// The tools the visitor is responsible for.
const responsibleFor = [{ id: 21, name: 'Figma', toolType: 'verktoy' }]

// The page asks for the global, the visitor's memberships, person, led units
// and own tools, the concepts and the newest tools.
const cms = (
  global: unknown,
  docs: unknown[] = tools,
  mine: unknown[] = memberships,
  { units = [section], leads = led, own = [], terms = concepts }: { units?: unknown[]; leads?: unknown[]; own?: unknown[]; terms?: unknown[] } = {},
) =>
  vi.fn(async (url: string, _init?: RequestInit) =>
    json(
      url.includes('/api/globals/')
        ? global
        : url.includes('/api/teammedlemskap')
          ? { docs: mine }
          : url.includes('/api/personer/')
            ? { id: 102, units }
            : url.includes('/api/enheter')
              ? { docs: leads }
              : url.includes('/api/begreper')
                ? { docs: terms }
                : new URL(url).searchParams.has('where[responsible][equals]')
                  ? { docs: own }
                  : { docs },
    ),
  )

// Each tile's link text, with the name and the line below it.
// A tile's text: its name, which is the link, and the line below it.
const tiles = (items: HTMLElement[]) => items.map((item) => [...item.querySelector('.ds-card')!.children].map((part) => part.textContent?.replace(/\s+/g, ' ').trim()).join(' '))

// The visitor's user, linked to a person (or not).
const visitor = (person: number | { id: number } | null) =>
  ({ user: { id: 1, email: 'v@example.com', person, collection: 'brukere' } }) as unknown as App.Locals

describe('front page', () => {
  beforeEach(() => {
    vi.mocked(getChanges).mockResolvedValue(changes)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks the CMS for the global as the visitor, with the illustration populated', async () => {
    const fetchMock = cms(frontPage)
    vi.stubGlobal('fetch', fetchMock)

    await render()

    const [url, init] = fetchMock.mock.calls.find(([url]) => url.includes('/api/globals/forside'))!
    expect(new URL(url).searchParams.get('depth')).toBe('1')
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
  })

  it('shows the texts at the top, with ilag’s own illustration when the global has none', async () => {
    vi.stubGlobal('fetch', cms(frontPage))

    const html = await render()

    expect(html).toMatch(/Rammeverk for team og leveranser[\s\S]*<h1[^>]*>Slik jobber vi sammen i Digdir<\/h1>[\s\S]*ilag er vår felles måte/)
    expect(html).toContain('<img src="/forside-illustrasjon.png" alt=""')
  })

  it('shows the global’s illustration when the visitor may read it', async () => {
    const image = { id: 3, alt: 'Folk rundt et bord', url: 'http://localhost:3000/api/medier/file/forside.png' }
    vi.stubGlobal('fetch', cms({ ...frontPage, image }))

    expect(await render()).toContain('<img src="http://localhost:3000/api/medier/file/forside.png" alt=""')
  })

  it('FS-02, FS-03: shows each entrance as a card whose title links on', async () => {
    vi.stubGlobal('fetch', cms(frontPage))

    const { getByRole } = parse(await render())

    // The title is the link, and the card around it is clickable.
    const link = getByRole('link', { name: 'Se organisasjonen' })
    expect(link.getAttribute('href')).toBe('/organisering/linjeorganisasjon')
    const card = link.closest('[data-clickdelegatefor]')!
    expect(card.getAttribute('data-clickdelegatefor')).toBe(link.id)
    expect(card.textContent).toContain('Ny i Digdir? Start med organisasjonen.')
    expect(getByRole('link', { name: 'Start veiviseren' }).getAttribute('href')).toBe('/verktoy/veiviser')
    expect(getByRole('heading', { level: 2, name: 'Start veiviseren' })).toBeTruthy()
  })

  it('FS-04: shows the concept of the day with its source, before the newest tools', async () => {
    const fetchMock = cms(frontPage, tools, [], { terms: [{ ...okr, sourceUrl: 'https://www.data.norge.no/okr' }] })
    vi.stubGlobal('fetch', fetchMock)

    const { getByRole } = parse(await render())

    const [, init] = fetchMock.mock.calls.find(([url]) => url.includes('/api/begreper'))!
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
    const region = getByRole('region', { name: 'Dagens begrep' })
    const card = within(region)
    expect(card.getByRole('heading', { level: 3, name: 'OKR' })).toBeTruthy()
    expect(card.getByText(okr.definition)).toBeTruthy()
    expect(card.getByRole('link', { name: 'data.norge.no' }).getAttribute('href')).toBe('https://www.data.norge.no/okr')
    expect(card.getByRole('link', { name: 'Alle begreper' }).getAttribute('href')).toBe('/verktoy/begreper')
    const next = getByRole('region', { name: 'Nytt i verktøykassen' })
    expect(region.compareDocumentPosition(next) & region.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('FS-05: asks for the two newest tools and shows them with the day they were added', async () => {
    const fetchMock = cms(frontPage)
    vi.stubGlobal('fetch', fetchMock)

    const { getByRole } = parse(await render())

    const [url] = fetchMock.mock.calls.find(([url]) => url.includes('/api/verktoy'))!
    const params = new URL(url).searchParams
    expect(params.get('sort')).toBe('-createdAt')
    expect(params.get('limit')).toBe('2')
    const card = within(getByRole('region', { name: 'Nytt i verktøykassen' }))
    expect(card.getByRole('link', { name: 'Hele verktøykassen' }).getAttribute('href')).toBe('/verktoy/verktoykasse')
    // Newest first. Each row: the name as a link, the day in short with the
    // full date as its title, and the description; not the type, as they are
    // all tools.
    const [first, second] = card.getAllByRole('listitem')
    const row = within(first)
    expect(row.getByRole('link', { name: 'Team Restart' }).getAttribute('href')).toBe('/verktoy/verktoykasse/14')
    const time = row.getByText('25. nov.')
    expect([time.getAttribute('datetime'), time.getAttribute('title')]).toEqual(['2026-11-25', '25. november 2026'])
    expect(row.getByText('En workshop for team som trenger en ny start.')).toBeTruthy()
    expect(row.queryByText(/Metode/)).toBeNull()
    expect(within(second).getByRole('link', { name: 'DevOps' })).toBeTruthy()
  })

  it('FS-06: shows the three newest changes, newest first, linking those that have a link', async () => {
    vi.stubGlobal('fetch', cms(frontPage))

    const { getByRole, queryByText } = parse(await render())

    const card = within(getByRole('region', { name: 'Endringer i ilag' }))
    const items = card.getAllByRole('listitem')
    // Each row: the change, and the day in short with the full date as its title.
    const rows = [
      ['Prinsippene kan filtreres.', '24. november 2026'],
      ['Verktøy på teamtypens side.', '20. november 2026'],
      ['Veiviseren er på plass.', '18. november 2026'],
    ]
    expect(items).toHaveLength(rows.length)
    rows.forEach(([title, date], i) => {
      const row = within(items[i])
      expect(row.getByText(title)).toBeTruthy()
      expect(row.getByRole('time').getAttribute('title')).toBe(date)
    })
    expect(card.getByText('24. nov.')).toBeTruthy()
    expect(queryByText('Den eldste endringen.')).toBeNull()
    expect(getByRole('link', { name: 'Prinsippene kan filtreres.' }).getAttribute('href')).toBe('/styring/prinsipper')
    expect(card.queryByRole('link', { name: 'Verktøy på teamtypens side.' })).toBeNull()
  })

  it('FS-08: shows the visitor\'s area above the other cards, with no card around it or its groups', async () => {
    vi.stubGlobal('fetch', cms(frontPage))

    const { getByRole } = parse(await render(visitor(102)))

    const area = getByRole('region', { name: 'Ditt område' })
    expect(getByRole('heading', { level: 2, name: 'Ditt område' })).toBeTruthy()
    expect(within(area).getAllByRole('heading', { level: 3 }).map((h) => h.textContent?.trim())).toEqual(['Dine team', 'Dine enheter'])
    expect(area.classList.contains('ds-card')).toBe(false)
    expect(getByRole('region', { name: 'Dine team' }).classList.contains('ds-card')).toBe(false)
    expect(getByRole('region', { name: 'Dine enheter' }).classList.contains('ds-card')).toBe(false)
    expect(area.compareDocumentPosition(getByRole('region', { name: 'Nytt i verktøykassen' })) & area.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('FS-08: shows the visitor\'s active teams with team type, linked to the team page', async () => {
    const fetchMock = cms(frontPage)
    vi.stubGlobal('fetch', fetchMock)

    const { getByRole } = parse(await render(visitor({ id: 102 })))

    const [url, init] = fetchMock.mock.calls.find(([url]) => url.includes('/api/teammedlemskap'))!
    expect(new URL(url).searchParams.get('where[person][equals]')).toBe('102')
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
    const group = within(getByRole('region', { name: 'Dine team' }))
    // Each team is a small card that links to its page, with its type if it has one.
    expect(tiles(group.getAllByRole('listitem'))).toEqual([
      'Arkitekturrådet',
      'Team Skjemabygger Produktteam',
    ])
    expect(group.getByRole('link', { name: 'Team Skjemabygger' }).getAttribute('href')).toBe('/organisering/team/7')
    // No link to all teams: the visitor's own are all the section is for.
    expect(group.queryByRole('link', { name: 'Alle team' })).toBeNull()
  })

  it('FS-08: leaves out inactive teams', async () => {
    vi.stubGlobal('fetch', cms(frontPage))

    const { getByRole } = parse(await render(visitor(102)))

    expect(within(getByRole('region', { name: 'Dine team' })).queryByText('Gammelt team')).toBeNull()
  })

  it('FS-08: shows the units the visitor belongs to and leads, not the units above, linked to the unit page', async () => {
    const fetchMock = cms(frontPage)
    vi.stubGlobal('fetch', fetchMock)

    const { getByRole } = parse(await render(visitor(102)))

    const [, init] = fetchMock.mock.calls.find(([url]) => url.includes('/api/personer/102'))!
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
    const [ledUrl] = fetchMock.mock.calls.find(([url]) => url.includes('/api/enheter'))!
    expect(new URL(ledUrl).searchParams.get('where[leader][equals]')).toBe('102')
    const group = within(getByRole('region', { name: 'Dine enheter' }))
    // From the top level down.
    expect(tiles(group.getAllByRole('listitem'))).toEqual([
      'Analyse Avdeling · du leder',
      'Skjemautvikling Seksjon',
    ])
    expect(group.getByRole('link', { name: 'Skjemautvikling' }).getAttribute('href')).toBe('/organisering/linjeorganisasjon/4')
  })

  it('FS-08: shows the tools the visitor is responsible for, linked to the tool page', async () => {
    const fetchMock = cms(frontPage, tools, [], { units: [], leads: [], own: responsibleFor })
    vi.stubGlobal('fetch', fetchMock)

    const { getByRole } = parse(await render(visitor(102)))

    const asked = fetchMock.mock.calls.map(([url]) => new URL(url).searchParams.get('where[responsible][equals]'))
    expect(asked).toContain('102')
    // The area shows with only tools in it.
    expect(within(getByRole('region', { name: 'Ditt område' })).getAllByRole('heading', { level: 3 })).toHaveLength(1)
    const link = within(getByRole('region', { name: 'Dine verktøy' })).getByRole('link', { name: 'Figma' })
    expect(link.getAttribute('href')).toBe('/verktoy/verktoykasse/21')
  })

  it('FS-08: puts a group with more than 3 below the shorter ones, which share a row', async () => {
    const teams = (count: number) =>
      Array.from({ length: count }, (_, i) => ({ id: i + 1, team: { id: i + 1, name: `Team ${i + 1}`, active: true, teamType: null } }))
    const order = async (count: number) => {
      vi.stubGlobal('fetch', cms(frontPage, tools, teams(count), { own: responsibleFor }))
      const area = within(parse(await render(visitor(102))).getByRole('region', { name: 'Ditt område' }))
      return area.getAllByRole('heading', { level: 3 }).map((h) => h.textContent?.trim())
    }

    expect(await order(3)).toEqual(['Dine team', 'Dine enheter', 'Dine verktøy'])
    expect(await order(4)).toEqual(['Dine enheter', 'Dine verktøy', 'Dine team'])
  })
  it('FS-08: shows the first 8 in a group, with a button for the rest only when there are more', async () => {
    const own = (count: number) => Array.from({ length: count }, (_, i) => ({ id: i + 1, name: `Verktøy ${i + 1}`, toolType: 'verktoy' }))

    vi.stubGlobal('fetch', cms(frontPage, tools, [], { units: [], leads: [], own: own(8) }))
    let group = within(parse(await render(visitor(102))).getByRole('region', { name: 'Dine verktøy' }))
    expect(group.getAllByRole('link')).toHaveLength(8)
    expect(group.queryByRole('button')).toBeNull()

    vi.stubGlobal('fetch', cms(frontPage, tools, [], { units: [], leads: [], own: own(9) }))
    group = within(parse(await render(visitor(102))).getByRole('region', { name: 'Dine verktøy' }))
    expect(group.getAllByRole('link')).toHaveLength(8)
    expect(group.getAllByRole('link', { hidden: true })).toHaveLength(9)
    expect(group.getByRole('button', { name: 'Vis alle 9', expanded: false })).toBeTruthy()
  })
  it('FS-08: leaves out a group with nothing in it, and the area when both are empty', async () => {
    const fetchMock = cms(frontPage)
    vi.stubGlobal('fetch', fetchMock)
    expect(parse(await render(visitor(null))).queryByRole('region', { name: 'Ditt område' })).toBeNull()
    expect(fetchMock.mock.calls.some(([url]) => /\/api\/(teammedlemskap|personer|enheter)/.test(url))).toBe(false)

    vi.stubGlobal('fetch', cms(frontPage, tools, [memberships[1]]))
    let page = parse(await render(visitor(102)))
    expect(page.queryByRole('region', { name: 'Dine team' })).toBeNull()
    expect(page.getByRole('region', { name: 'Dine enheter' })).toBeTruthy()

    vi.stubGlobal('fetch', cms(frontPage, tools, memberships, { units: [], leads: [] }))
    page = parse(await render(visitor(102)))
    expect(page.getByRole('region', { name: 'Dine team' })).toBeTruthy()
    expect(page.queryByRole('region', { name: 'Dine enheter' })).toBeNull()

    vi.stubGlobal('fetch', cms(frontPage, tools, [], { units: [], leads: [] }))
    expect(parse(await render(visitor(102))).queryByRole('region', { name: 'Ditt område' })).toBeNull()
  })

  it('leaves out what has no content, and says so when nothing is filled in', async () => {
    vi.mocked(getChanges).mockResolvedValue([])
    vi.stubGlobal('fetch', cms({ id: 1, entries: [] }, [], [], { terms: [] }))

    const html = await render()

    expect(html).toContain('Forsiden er ikke fylt ut ennå.')
    expect(html).toMatch(/<h1[^>]*>ilag<\/h1>/)
    expect(html).not.toContain('Dagens begrep')
    expect(html).not.toContain('Nytt i verktøykassen')
    expect(html).not.toContain('Endringer i ilag')
    expect(html).not.toContain('forside-illustrasjon')
  })

  it('shows who is logged in, with a way to log out, in the site header', async () => {
    vi.stubGlobal('fetch', cms(frontPage))

    const html = await render({
      user: { email: 'kari@digdir.no', firstName: 'Kari', lastName: 'Nordmann' } as App.Locals['user'],
    })

    expect(html).toContain('Kari Nordmann')
    expect(html).toContain('action="/logg-ut"')
    expect(html).toContain('aria-label="Meny"')
  })
})
