import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { within } from '@testing-library/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Team from '../src/pages/organisering/team/[id].astro'
import { concepts, teammandat } from './concepts'
import { cookie, json, nettverk, skjemabygger } from './teams'
import { backLink, trail } from './breadcrumbs'
import { approvedMandate, draftVersion, joined, withVersions } from './mandates'
import { parse } from './dom'

// The mandate section, from its heading to the end of the section.
const mandateSection = (html: string) => html.match(/id="mandat"[\s\S]*?<\/section>/)?.[0] ?? ''

const render = async (id: string, locals: App.Locals = {}, search = '') => {
  const container = await AstroContainer.create()
  return container.renderToResponse(Team, {
    params: { id },
    locals,
    request: new Request(`http://localhost/organisering/team/${id}${search}`, { headers: { cookie } }),
  })
}

describe('team page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('TO-02, TO-03: shows the team type, and the members with all their roles', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json(skjemabygger))
    vi.stubGlobal('fetch', fetchMock)

    const res = await render('7')
    const html = await res.text()

    const url = new URL(fetchMock.mock.calls[0]![0])
    expect(url.pathname).toBe('/api/team/7')
    expect(url.searchParams.get('depth')).toBe('3')
    expect(res.status).toBe(200)
    expect(html).toContain('Team Skjemabygger')
    // The team type links to its page.
    expect(html).toMatch(/<a class="ds-tag"[^>]*href="\/organisering\/teamtyper\/1"[^>]*>\s*Produktteam/)
    expect(html).toContain('Teamleder, Produkteier')
    expect(trail(html)).toEqual([
      ['Hjem', '/'],
      ['Team', '/organisering/team'],
      ['Team Skjemabygger', '/organisering/team/7'],
    ])
  })

  it('puts the mandate and links in one column, and the people and tools in the other, like the design', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))

    const { container } = parse(await (await render('7')).text())
    const columns = [...container.querySelectorAll('.columns > .column')].map((column) =>
      [...column.querySelectorAll(':scope > section > h2')].map((h2) => h2.textContent),
    )

    expect(columns).toEqual([
      ['Mandat', 'Lenker'],
      ['Hvem er vi?', 'Teameier', 'Våre brukergrupper', 'Verktøy teamet bruker'],
    ])
  })

  it('TO-14: shows the user groups the team delivers to, in the styringsfundament\'s order', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))

    const html = await (await render('7')).text()

    const section = html.match(/id="brukergrupper"[\s\S]*?<\/section>/)![0]
    const tags = [...section.matchAll(/class="ds-tag"[^>]*>\s*([^<]+?)\s*</g)].map((m) => m[1])
    expect(tags).toEqual(['Innbyggarar', 'Næringslivet'])
    expect(section).toMatch(/href="\/styring\/styringsfundament#brukarar"[^>]*>Om brukergruppene i styringsfundamentet/)
  })

  it('TO-14: says when a team has no user groups yet', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ ...skjemabygger, userGroups: [] })))

    const html = await (await render('7')).text()

    expect(html.match(/id="brukergrupper"[\s\S]*?<\/section>/)![0]).toContain('Brukergrupper ikke registrert.')
  })

  it('TO-03: shows the team owner in a box of their own, with location and unit', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))

    const html = await (await render('7')).text()
    const [, members, owner] = html.split(/Hvem er vi\?<\/h2>|Teameier<\/h2>/)

    expect(members).not.toContain('Magnus Johansen')
    expect(owner).toContain('Magnus Johansen')
    expect(owner).toContain('Leikanger')
    expect(owner).toContain('Organisasjonslæring')
    // The design's line by the team type.
    expect(html.slice(0, html.indexOf('<h1'))).toMatch(/Teameier: Magnus Johansen/)
  })

  it('TO-03: finds the team owner by the role\'s code, whatever the role is called', async () => {
    const renamed = {
      ...skjemabygger,
      members: {
        docs: [
          { id: 9, person: { id: 9, fullName: 'Kari Nordmann' }, roles: [{ id: 1, name: 'Eier', code: 'teameier' }] },
          { id: 10, person: { id: 10, fullName: 'Ola Nordmann' }, roles: [{ id: 2, name: 'Teameier', code: 'annet' }] },
        ],
      },
    }
    vi.stubGlobal('fetch', vi.fn(async () => json(renamed)))

    const [, members, owner] = (await (await render('7')).text()).split(/Hvem er vi\?<\/h2>|Teameier<\/h2>/)

    expect(owner).toContain('Kari Nordmann')
    expect(owner).not.toContain('Ola Nordmann')
    expect(members).toContain('Ola Nordmann')
  })

  it('RO-08: shows what a member contributes to the team with, under their name', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))

    const { getByRole } = parse(await (await render('7')).text())
    const members = within(getByRole('heading', { name: 'Hvem er vi?' }).closest('section')!)
    const [emma, ida] = members.getAllByRole('listitem')

    expect(within(emma!).getByText('Frontendutvikler')).toBeTruthy()
    // A member without a text shows only the name and roles.
    expect(ida!.textContent).not.toContain('Frontendutvikler')
  })

  it('RO-08: shows what the team owner contributes with, only when it is registered', async () => {
    const owner = skjemabygger.members.docs[0]!
    const withText = {
      ...skjemabygger,
      members: { docs: [{ ...owner, contributesToTeamWith: 'Produktstrategi' }] },
    }
    vi.stubGlobal('fetch', vi.fn(async () => json(withText)))
    const box = (html: string) => within(parse(html).getByRole('heading', { name: 'Teameier' }).closest('section')!)

    const shown = box(await (await render('7')).text())
    expect(shown.getByText('Bidrar med')).toBeTruthy()
    expect(shown.getByText('Produktstrategi')).toBeTruthy()

    vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))
    expect(box(await (await render('7')).text()).queryByText('Bidrar med')).toBeNull()
  })

  it('says when the owner has no location or unit, or there is no owner', async () => {
    const withOwner = {
      ...skjemabygger,
      members: {
        docs: [
          {
            id: 9,
            person: { id: 9, fullName: 'Kari Nordmann' },
            roles: [{ id: 1, name: 'Teameier', code: 'teameier' }],
          },
        ],
      },
    }
    vi.stubGlobal('fetch', vi.fn(async () => json(withOwner)))
    expect(await (await render('7')).text()).toMatch(
      /Lokasjon.*Ikke registrert.*Linjetilhørighet.*Ikke registrert/s,
    )

    vi.stubGlobal('fetch', vi.fn(async () => json(nettverk)))
    expect(await (await render('8')).text()).toContain('Teameier ikke registrert.')
  })

  it('shows the avatars in the accent colour, as in Folk and on the unit page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))

    const html = await (await render('7')).text()
    const avatars = html.match(/<span[^>]*class="ds-avatar"[^>]*>/g)!

    expect(avatars).toHaveLength(3)
    for (const avatar of avatars) expect(avatar).toContain('data-color="accent"')
  })

  it('links the owner and the members to their pages in Folk, except those who have left', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))

    const html = await (await render('7')).text()

    expect(html).toMatch(/href="\/folk\/101"[^>]*>Magnus Johansen</)
    expect(html).toMatch(/href="\/folk\/102"[^>]*>Emma Kristiansen</)
    expect(html).toContain('Ida Haugen')
    expect(html).not.toContain('href="/folk/103"')
  })

  it('lists the members by name', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))

    const html = await (await render('7')).text()

    const order = ['Emma Kristiansen', 'Ida Haugen'].map((name) => html.indexOf(name))
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  it('says so when the team has no members', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(nettverk)))

    expect(await (await render('8')).text()).toContain('Ingen medlemmer registrert ennå.')
  })

  it('TO-07: lists the tools the team uses as links to the toolbox', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))

    const html = await (await render('7')).text()
    const [, tools] = html.split('Verktøy teamet bruker</h2>')

    expect(tools).toMatch(/<a class="ds-link"[^>]*href="\/verktoy\/verktoykasse\/1"[^>]*>\s*Figma/)
    expect(tools).toMatch(/<a class="ds-link"[^>]*href="\/verktoy\/verktoykasse\/4"[^>]*>\s*OKR/)
    expect(tools.indexOf('Figma')).toBeLessThan(tools.indexOf('OKR'))
  })

  it('TO-07: says so when the team has registered no tools', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(nettverk)))

    expect(await (await render('8')).text()).toContain('Ingen verktøy registrert ennå.')
  })

  it('TO-18: puts the links in one box per type, in a fixed order, with untyped links last', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))

    const { container } = parse(await (await render('7')).text())
    const groups = [...container.querySelectorAll('[aria-labelledby="lenker"] section')].map((group) => ({
      heading: group.querySelector('h3')?.textContent,
      links: [...group.querySelectorAll('a')].map((a) => [a.textContent?.trim(), a.getAttribute('href')]),
    }))

    expect(groups).toEqual([
      {
        heading: 'Kodelager',
        links: [
          ['Kildekoden på GitHub', 'https://github.com/digdir/skjemabygger'],
          ['Designsystemet på GitHub', 'https://github.com/digdir/designsystemet'],
        ],
      },
      {
        heading: 'Kommunikasjon',
        links: [['#team-skjemabygger på Slack', 'https://digdir.slack.com/archives/C0000000']],
      },
      { heading: 'Andre lenker', links: [['Tavla vår i Miro', 'https://miro.com/app/board/eksempel']] },
    ])
  })

  it('TO-18: shows the site each link goes to under it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))

    const { container } = parse(await (await render('7')).text())
    const items = [...container.querySelectorAll('[aria-labelledby="lenker"] li')].map((li) =>
      li.textContent?.replace(/\s+/g, ' ').trim(),
    )

    expect(items).toEqual([
      'Kildekoden på GitHub github.com',
      'Designsystemet på GitHub github.com',
      '#team-skjemabygger på Slack digdir.slack.com',
      'Tavla vår i Miro miro.com',
    ])
  })

  it('TO-18: says so when the team has no links', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(nettverk)))

    expect(await (await render('8')).text()).toContain('Teamet har ikke lagt inn lenker ennå.')
  })

  it('TO-04, TO-16: shows the approved mandate first, with its status and approval date', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ ...skjemabygger, mandate: joined(approvedMandate()) })))

    const html = await (await render('7')).text()
    const mandate = mandateSection(html)

    expect(html.indexOf('id="mandat"')).toBeLessThan(html.indexOf('Teameier</h2>'))
    expect(mandate).toMatch(/<span class="ds-tag" data-color="success"[^>]*>\s*Gjeldende/)
    expect(mandate).toContain('Godkjent 15. september 2026')
    for (const label of ['Hva skal vi løse?', 'Hva skal vi oppnå?', 'Hva forventes av oss?', 'Hvordan samarbeider vi med andre?']) {
      expect(mandate).toMatch(new RegExp(`<h3[^>]*>\\s*${label.replace('?', '\\?')}`))
    }
    // TO-09: the fields are markdown.
    expect(mandate).toContain('<strong>gode</strong>')
    expect(mandate).toContain('<a href="https://example.com/innsikt" class="ds-link">innsikten</a>')
    expect(mandate).toContain('<li>Et nytt skjema på under en dag.</li>')
    expect(mandate).not.toContain('ikke komplett')
  })

  it('TO-10: says the mandate is incomplete, and which fields are missing', async () => {
    // A mandate that has never been approved: the join brings it to an
    // editor, and the draft comes from the versions.
    const incomplete = { status: 'draft', _status: 'draft', approvedAt: null, outcomes: null, collaboration: '  ', publishDraft: false }
    const team = json({ ...skjemabygger, mandate: joined(approvedMandate(incomplete)) })
    vi.stubGlobal('fetch', vi.fn(withVersions(() => team, draftVersion(incomplete))))

    const mandate = mandateSection(await (await render('7')).text())

    expect(mandate).toMatch(/<div class="ds-alert" data-color="warning"[^>]*>[\s\S]*Mandatet er ikke komplett\. Teamet fyller ut resten selv/)
    expect(mandate).toMatch(/<li[^>]*>Hva skal vi oppnå\?<\/li>\s*<li[^>]*>Hvordan samarbeider vi med andre\?<\/li>/)
    expect(mandate.match(/Ikke registrert ennå/g)).toHaveLength(2)
    // TO-16: a mandate that has never been approved is a draft, which only its editors get.
    expect(mandate).toMatch(/data-color="warning"[^>]*>\s*Utkast/)
    expect(mandate).toContain('Ikke godkjent ennå')
  })

  it('says so when the team has no mandate the visitor may see', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ ...skjemabygger, mandate: joined() })))
    expect(mandateSection(await (await render('7')).text())).toContain('Mandat ikke registrert.')

    vi.stubGlobal('fetch', vi.fn(async () => json(nettverk)))
    expect(mandateSection(await (await render('8')).text())).toContain('Mandat ikke registrert.')
  })

  describe('TO-19: a draft of the mandate', () => {
    // The mandate section as a visitor finds it.
    const section = (html: string) => parse(html).getByRole('region', { name: 'Mandat' })

    it('asks the CMS for the latest version of the team\'s mandate, as the visitor', async () => {
      const fetchMock = vi.fn(withVersions(() => json(skjemabygger)))
      vi.stubGlobal('fetch', fetchMock)

      await render('7')

      const calls = fetchMock.mock.calls as unknown as [string, RequestInit?][]
      const [url, init] = calls.find(([u]) => new URL(u).pathname === '/api/mandater/versions')!
      const params = new URL(url).searchParams
      expect(params.get('where[version.team][equals]')).toBe('7')
      expect(params.get('where[latest][equals]')).toBe('true')
      expect(params.get('where[version._status][equals]')).toBe('draft')
      expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
    })

    it('shows a draft on its own, clearly marked, when nothing is approved', async () => {
      vi.stubGlobal('fetch', vi.fn(withVersions(() => json({ ...skjemabygger, mandate: joined() }), draftVersion())))

      const mandate = within(section(await (await render('7')).text()))

      expect(mandate.getByText('Utkast')).toBeTruthy()
      expect(mandate.getByText('Ikke godkjent ennå. Sist endret 10. desember 2026.')).toBeTruthy()
      expect(mandate.getByText('Det er fortsatt vanskelig å lage skjema, og nå også å endre dem.')).toBeTruthy()
      expect(mandate.queryByText('Gjeldende')).toBeNull()
      expect(mandate.queryByText('Mandat ikke registrert.')).toBeNull()
    })

    it('tells an editor when only those who edit the mandate see the draft', async () => {
      const team = json({ ...skjemabygger, mandate: joined() })
      vi.stubGlobal('fetch', vi.fn(withVersions(() => team, draftVersion({ publishDraft: false }))))

      const mandate = within(section(await (await render('7')).text()))

      expect(
        mandate.getByText('Ikke godkjent ennå. Bare de som kan redigere mandatet, ser det. Sist endret 10. desember 2026.'),
      ).toBeTruthy()
    })

    it('shows the approved mandate, with a link to compare it with the draft of the next version', async () => {
      const team = json({ ...skjemabygger, mandate: joined(approvedMandate()) })
      vi.stubGlobal('fetch', vi.fn(withVersions(() => team, draftVersion())))

      const mandate = within(section(await (await render('7')).text()))

      expect(mandate.getByText('Gjeldende')).toBeTruthy()
      expect(mandate.getByText(/Det finnes et utkast til neste versjon av mandatet, sist endret 10\. desember 2026\./)).toBeTruthy()
      const link = mandate.getByRole('link', { name: 'Sammenlign utkastet med gjeldende mandat' })
      expect(link.getAttribute('href')).toBe('/organisering/team/7?mandat=sammenlign#mandat')
      // The draft itself only in the comparison.
      expect(mandate.queryByText('Det er fortsatt vanskelig å lage skjema, og nå også å endre dem.')).toBeNull()
    })

    it('compares the approved mandate and the draft side by side, field by field, across the page', async () => {
      const team = json({ ...skjemabygger, mandate: joined(approvedMandate()) })
      vi.stubGlobal('fetch', vi.fn(withVersions(() => team, draftVersion())))

      const html = await (await render('7', {}, '?mandat=sammenlign')).text()
      const mandate = within(section(html))

      // The approved text and the draft's, each labelled.
      expect(mandate.getByText(/Det er vanskelig å lage/)).toBeTruthy()
      expect(mandate.getByText('Det er fortsatt vanskelig å lage skjema, og nå også å endre dem.')).toBeTruthy()
      expect(mandate.getAllByText('Gjeldende', { selector: 'p' })).toHaveLength(4)
      expect(mandate.getAllByText('Utkast', { selector: 'p' })).toHaveLength(4)
      // Only the first field changed.
      expect(mandate.getAllByText('Uendret')).toHaveLength(3)
      expect(mandate.getByRole('link', { name: 'Lukk sammenligningen' }).getAttribute('href')).toBe(
        '/organisering/team/7#mandat',
      )
      // Above the columns, not in one of them.
      const { container } = parse(html)
      expect(container.querySelector('.columns #mandat')).toBeNull()
      expect(container.querySelectorAll('#mandat')).toHaveLength(1)
    })

    it('shows the approved mandate as usual when there is no draft to compare with', async () => {
      vi.stubGlobal('fetch', vi.fn(withVersions(() => json({ ...skjemabygger, mandate: joined(approvedMandate()) }))))

      const mandate = within(section(await (await render('7', {}, '?mandat=sammenlign')).text()))

      expect(mandate.queryByRole('link', { name: 'Lukk sammenligningen' })).toBeNull()
      expect(mandate.queryByText(/Det finnes et utkast/)).toBeNull()
      expect(mandate.getByText('Gjeldende')).toBeTruthy()
    })
  })

  it('BG-06: explains a concept in the description in a popover, read once as the visitor', async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
      new URL(url).pathname === '/api/begreper'
        ? json({ docs: concepts })
        : json({ ...skjemabygger, description: 'Teamet bruker OKR og <b>OKR</b> igjen.' }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const html = await (await render('7')).text()

    const reads = fetchMock.mock.calls.filter(([url]) => new URL(url).pathname === '/api/begreper')
    expect(reads).toHaveLength(1)
    expect(new Headers(reads[0]![1]?.headers).get('Authorization')).toBe('JWT visitor-token')
    // The first use only, as a button opening the concept's popover.
    const buttons = [...html.matchAll(/<button type="button" data-popover="inline" popovertarget="([^"]+)"[^>]*>([^<]+)<\/button>/g)]
    expect(buttons.map((m) => m[2])).toEqual(['OKR'])
    const id = buttons[0]![1]
    expect(html).toMatch(new RegExp(`<div class="ds-popover[^"]*" id="${id}" popover[^>]*>[\\s\\S]*?Objectives and key results`))
    // «Teamet» is a concept that isn't explained automatically, and the text is escaped.
    expect(html).not.toMatch(/<button[^>]*>Teamet<\/button>/)
    expect(html).toContain('&lt;b&gt;OKR&lt;/b&gt;')
  })

  it('BG-06: explains both concepts when they share a word, in one popover', async () => {
    const enhetsmandat = { id: 6, name: 'Enhetsmandat', definition: 'Beskriver hvorfor enheten finnes.', variants: ['mandatet'], autoLink: true }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        new URL(url).pathname === '/api/begreper'
          ? json({ docs: [{ ...teammandat, variants: ['mandatet'] }, enhetsmandat] })
          : json({ ...skjemabygger, description: 'Mandatet er godkjent.' }),
      ),
    )

    const html = await (await render('7')).text()

    const ids = [...html.matchAll(/class="ds-popover[^"]*" id="([^"]+)"/g)].map((m) => m[1])
    expect(ids).toHaveLength(1)
    expect(html).toContain(`popovertarget="${ids[0]}"`)
    const popover = html.slice(html.indexOf(`id="${ids[0]}"`))
    expect(popover).toMatch(/Enhetsmandat[\s\S]*Beskriver hvorfor enheten finnes[\s\S]*Teammandat[\s\S]*Beskriver hvorfor teamet finnes/)
  })

  it('BG-06: shows the description unmarked when the concepts can’t be read', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        new URL(url).pathname === '/api/begreper'
          ? json({ errors: [{ message: 'Feil' }] }, 500)
          : json({ ...skjemabygger, description: 'Teamet bruker OKR.' }),
      ),
    )

    const res = await render('7')
    const html = await res.text()

    expect(res.status).toBe(200)
    expect(html).toContain('Teamet bruker OKR.')
    expect(html).not.toContain('popovertarget')
  })

  it('answers 404 when the CMS has no such team', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ errors: [{ message: 'Not Found' }] }, 404)))

    const res = await render('99999')

    expect(res.status).toBe(404)
    const html = await res.text()
    expect(html).toContain('Fant ikke teamet')
    expect(backLink(html)).toEqual(['Team', '/organisering/team'])
  })

  it('answers 404 without asking the CMS when the id is not a number', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    expect((await render('abc')).status).toBe(404)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  describe('TB-06: «Ikke med i teamet?»', () => {
    // The visitor's user, linked to a person in the team fixture (teams.ts
    // gives membership n the person 100 + n).
    const visitor = (person: number | { id: number } | null) =>
      ({ user: { id: 1, email: 'v@example.com', person, collection: 'brukere' } }) as unknown as App.Locals

    const page = async (locals: App.Locals) => {
      vi.stubGlobal('fetch', vi.fn(async () => json(skjemabygger)))
      return parse(await (await render('7', locals)).text())
    }

    it('shows the button by the visitor\'s own name only', async () => {
      const { getAllByRole, getByRole } = await page(visitor(102))

      expect(getAllByRole('button', { name: 'Ikke med i teamet?' })).toHaveLength(1)
      const row = getByRole('button', { name: 'Ikke med i teamet?' }).closest('li')!
      expect(row.textContent).toContain('Emma Kristiansen')
    })

    it('finds the visitor also when their person is populated', async () => {
      const { getAllByRole } = await page(visitor({ id: 102 }))

      expect(getAllByRole('button', { name: 'Ikke med i teamet?' })).toHaveLength(1)
    })

    it('shows no button to a visitor who is not listed, is the owner, or has no person', async () => {
      for (const person of [999, 101, null]) {
        const { queryByRole } = await page(visitor(person))
        expect(queryByRole('button', { name: 'Ikke med i teamet?' })).toBeNull()
      }
    })

    it('sends a medlemskap about the team with the visitor as reporter, after confirming', async () => {
      const { getByText } = await page(visitor(102))

      // A closed dialog has no accessible name, so it's found by its heading.
      const form = getByText('Er du ikke med i Team Skjemabygger?').closest('dialog')!.querySelector('form')!
      const action = new URL(form.getAttribute('action')!, 'http://localhost')
      expect(form.getAttribute('method')).toBe('post')
      expect(action.pathname).toBe('/meld-fra')
      expect(action.searchParams.get('side')).toBe('/organisering/team/7')
      expect(action.searchParams.get('tittel')).toBe('Team Skjemabygger')
      const field = (name: string) => form.querySelector<HTMLInputElement>(`input[name="${name}"]`)!.value
      expect(field('category')).toBe('medlemskap')
      expect(field('contactMe')).toBe('on')
      expect(field('text')).toBe(
        'Emma Kristiansen står oppført som medlem av Team Skjemabygger (Teamleder, Produkteier), men er ikke med i teamet.',
      )
    })
  })
})
