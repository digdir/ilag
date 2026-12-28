import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import UnitMandate from '../src/pages/organisering/linjeorganisasjon/[id]/mandat.astro'
import TeamMandate from '../src/pages/organisering/team/[id]/mandat.astro'
import { trail } from './breadcrumbs'
import { parse } from './dom'
import { approvedMandate, draftVersion, joined, withVersions } from './mandates'
import { cookie, json, skjemabygger } from './teams'

const unit = {
  id: 2,
  name: 'Fellesløsninger',
  code: 'FEL',
  level: 'division',
  description: null,
  parent: { id: 1, name: 'Digitaliseringsdirektoratet' },
  leader: null,
  advisesAllOfDigdir: false,
  active: true,
}

const LABELS = ['Hva skal vi løse?', 'Hva skal vi oppnå?', 'Hva forventes av oss?', 'Hvordan samarbeider vi med andre?']
const DRAFT_TEXT = 'Det er fortsatt vanskelig å lage skjema, og nå også å endre dem.'

const render = async (page: typeof TeamMandate, path: string, id: string) => {
  const container = await AstroContainer.create()
  return container.renderToResponse(page, {
    params: { id },
    request: new Request(`http://localhost${path}`, { headers: { cookie } }),
  })
}

const teamPage = async (mandate: unknown, versions: unknown[] = [], search = '') => {
  vi.stubGlobal('fetch', vi.fn(withVersions(() => json({ ...skjemabygger, mandate }), ...versions)))
  return (await render(TeamMandate, `/organisering/team/7/mandat${search}`, '7')).text()
}

const unitPage = async (mandate: unknown, versions: unknown[] = [], search = '') => {
  const rest = (url: string) =>
    json(new URL(url).pathname === '/api/enheter/2' ? { ...unit, mandate } : { docs: [] })
  vi.stubGlobal('fetch', vi.fn(withVersions(rest, ...versions)))
  return (await render(UnitMandate, `/organisering/linjeorganisasjon/2/mandat${search}`, '2')).text()
}

const fields = (html: string) =>
  parse(html)
    .getAllByRole('heading', { level: 2 })
    .map((h) => h.textContent?.trim())
    .filter((text) => LABELS.includes(text ?? ''))

describe('mandate pages', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('TO-04, TO-09, TO-16: shows a team\'s whole mandate, with its status and a way back', async () => {
    const html = await teamPage(joined(approvedMandate()))
    const page = parse(html)

    expect(page.getByRole('heading', { level: 1, name: 'Mandat' })).toBeTruthy()
    expect(page.getByText('Gjeldende')).toBeTruthy()
    expect(page.getByText('Godkjent 15. september 2026')).toBeTruthy()
    expect(fields(html)).toEqual(LABELS)
    expect(page.getByText('gode').tagName).toBe('STRONG')
    expect(page.getByRole('link', { name: 'innsikten' }).getAttribute('href')).toBe('https://example.com/innsikt')
    expect(page.queryByText(/ikke komplett/)).toBeNull()
    // The breadcrumbs also have a link named «Tilbake til …».
    expect(page.getByRole('link', { name: 'Tilbake til teamet' }).getAttribute('href')).toBe('/organisering/team/7')
    expect(trail(html).slice(-2)).toEqual([
      [skjemabygger.name, '/organisering/team/7'],
      ['Mandat', '/organisering/team/7/mandat'],
    ])
  })

  it('LO-02, LO-04: shows a unit\'s whole mandate, below the units above it', async () => {
    const html = await unitPage(joined(approvedMandate()))
    const page = parse(html)

    expect(page.getByText('Fellesløsninger · Divisjon')).toBeTruthy()
    expect(fields(html)).toEqual(LABELS)
    expect(page.getByRole('link', { name: 'Tilbake til enheten' }).getAttribute('href')).toBe(
      '/organisering/linjeorganisasjon/2',
    )
    expect(trail(html).slice(-3).map(([label]) => label)).toEqual([
      'Digitaliseringsdirektoratet',
      'Fellesløsninger',
      'Mandat',
    ])
  })

  it('TO-10: says the mandate is incomplete, and which fields are missing', async () => {
    const page = parse(await teamPage(joined(approvedMandate({ outcomes: null, collaboration: '  ' }))))

    expect(page.getByText(/Mandatet er ikke komplett\. Teamet fyller ut resten selv/)).toBeTruthy()
    const missing = page.getAllByRole('listitem').map((li) => li.textContent?.trim())
    expect(missing).toEqual(expect.arrayContaining(['Hva skal vi oppnå?', 'Hvordan samarbeider vi med andre?']))
    expect(page.getAllByText('Ikke registrert ennå')).toHaveLength(2)
  })

  it('TO-19: shows a draft on its own, clearly marked, when nothing is approved', async () => {
    const page = parse(await teamPage(joined(), [draftVersion()]))

    expect(page.getByText('Utkast')).toBeTruthy()
    expect(page.getByText('Ikke godkjent ennå. Sist endret 10. desember 2026.')).toBeTruthy()
    expect(page.getByText(DRAFT_TEXT)).toBeTruthy()
    expect(page.queryByText('Gjeldende')).toBeNull()
  })

  it('TO-19: tells an editor when only those who edit the mandate see the draft', async () => {
    const page = parse(await teamPage(joined(), [draftVersion({ publishDraft: false })]))

    expect(
      page.getByText('Ikke godkjent ennå. Bare de som kan redigere mandatet, ser det. Sist endret 10. desember 2026.'),
    ).toBeTruthy()
  })

  it('TO-19: shows the approved mandate, with a link to compare it with the draft', async () => {
    const page = parse(await teamPage(joined(approvedMandate()), [draftVersion()]))

    expect(page.getByText(/Det finnes et utkast til neste versjon av mandatet, sist endret 10\. desember 2026\./)).toBeTruthy()
    expect(page.getByRole('link', { name: 'Sammenlign utkastet med gjeldende mandat' }).getAttribute('href')).toBe(
      '/organisering/team/7/mandat?mandat=sammenlign',
    )
    expect(page.queryByText(DRAFT_TEXT)).toBeNull()
  })

  it.each([
    ['team', teamPage, '/organisering/team/7/mandat'],
    ['unit', unitPage, '/organisering/linjeorganisasjon/2/mandat'],
  ])('TO-19: compares a %s\'s approved mandate and the draft, field by field', async (_, open, path) => {
    const page = parse(await open(joined(approvedMandate()), [draftVersion()], '?mandat=sammenlign'))

    expect(page.getByText(/Det er vanskelig å lage/)).toBeTruthy()
    expect(page.getByText(DRAFT_TEXT)).toBeTruthy()
    expect(page.getAllByText('Gjeldende', { selector: 'p' })).toHaveLength(4)
    expect(page.getAllByText('Utkast', { selector: 'p' })).toHaveLength(4)
    // Only the first field changed.
    expect(page.getAllByText('Uendret')).toHaveLength(3)
    expect(page.getByRole('link', { name: 'Lukk sammenligningen' }).getAttribute('href')).toBe(path)
  })

  it('TO-19: shows the approved mandate as usual when there is no draft to compare with', async () => {
    const page = parse(await teamPage(joined(approvedMandate()), [], '?mandat=sammenlign'))

    expect(page.queryByRole('link', { name: 'Lukk sammenligningen' })).toBeNull()
    expect(page.queryByText(/Det finnes et utkast/)).toBeNull()
    expect(page.getByText('Gjeldende')).toBeTruthy()
  })

  it('says so when there is no mandate the visitor may see', async () => {
    expect(parse(await teamPage(joined())).getByText('Mandat ikke registrert.')).toBeTruthy()
  })

  it('answers 404 when the team or the unit is not found', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ errors: [{ message: 'Not Found' }] }, 404)))

    for (const [page, path] of [
      [TeamMandate, '/organisering/team/99/mandat'],
      [UnitMandate, '/organisering/linjeorganisasjon/99/mandat'],
    ] as const) {
      const res = await render(page, path, '99')
      expect(res.status).toBe(404)
      expect(await res.text()).toMatch(/Fant ikke (teamet|enheten)/)
    }
  })
})
