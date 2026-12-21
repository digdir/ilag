import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Nytt from '../src/pages/organisering/team/nytt.astro'
import Teamoversikt from '../src/pages/organisering/team/index.astro'
import { parse } from './dom'
import { cookie, json, teamTypes } from './teams'

// Reporting a new team from Teamoversikt (TB-07).

/** A CMS that answers what the pages ask for, and `created` to a new report. */
const stubCms = (created = () => json({ doc: { id: 1 } }, 201)) => {
  const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
    if (init?.method === 'POST') return created()
    const { pathname } = new URL(input)
    if (pathname === '/api/teamtyper') return json(teamTypes)
    return json({ docs: [] })
  })
  vi.stubGlobal('fetch', fetchMock)
  return () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')
}

const render = async (page: typeof Nytt, path: string, form?: string[][]) => {
  const container = await AstroContainer.create()
  return container.renderToResponse(page, {
    request: new Request(new URL(path, 'http://localhost:4321'), {
      headers: { cookie },
      ...(form && { method: 'POST', body: new URLSearchParams(form) }),
    }),
  })
}

const post = (form: string[][]) => render(Nytt, '/organisering/team/nytt', form)

const filledIn = [
  ['name', ' Team Datadeling '],
  ['owner', '4'],
  ['members', '12'],
  ['members', '4'],
  ['teamType', '1'],
  ['userGroups', 'innbyggarar'],
  ['userGroups', 'naeringslivet'],
  ['userGroups', 'innbyggarar'],
  ['userGroups', 'ukjent'],
  ['description', 'Deler data'],
]

describe('report a new team (TB-07)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens the form in a dialog from Teamoversikt, also when there are no teams', async () => {
    stubCms()
    const { container, getByRole } = parse(await (await render(Teamoversikt, '/organisering/team')).text())

    const button = getByRole('button', { name: 'Meld fra om nytt team' })
    expect(button.getAttribute('command')).toBe('show-modal')
    const dialog = container.querySelector(`dialog#${button.getAttribute('commandfor')}`)!
    expect(dialog.querySelector('form')!.getAttribute('action')).toBe('/organisering/team/nytt')
    expect(dialog.textContent).toContain('Navnet ditt sendes med')
  })

  it('requires a name, a teameier and at least one user group, and nothing else', async () => {
    stubCms()
    const { container } = parse(await (await render(Teamoversikt, '/organisering/team')).text())
    const { getByLabelText, getByRole } = parse(container.querySelector('dialog#nytt-team')!.innerHTML)

    for (const label of ['Navn på teamet (må fylles ut)', 'Eier (må fylles ut)']) {
      expect(getByLabelText(label).hasAttribute('required')).toBe(true)
    }
    for (const label of ['Leder', 'Medlemmer', 'Kort beskrivelse']) {
      expect(getByLabelText(label).hasAttribute('required')).toBe(false)
    }
    // Each is required until one is chosen.
    for (const [value, name] of [
      ['offentleg-sektor', 'Offentleg sektor'],
      ['innbyggarar', 'Innbyggarar'],
      ['naeringslivet', 'Næringslivet'],
      ['frivillig-sektor', 'Frivillig sektor'],
      ['interne', 'Interne'],
    ]) {
      const box = getByRole('checkbox', { name })
      expect(box.getAttribute('name')).toBe('userGroups')
      expect(box.getAttribute('value')).toBe(value)
      expect(box.hasAttribute('required')).toBe(true)
    }
    // One tab stop, with the arrow keys between the chips, as for the radios.
    expect(getByRole('group', { name: 'Brukergrupper teamet leverer til (må fylles ut)' }).getAttribute('focusgroup')).toBe(
      'toolbar',
    )
    expect(getByRole('radio', { name: 'Vet ikke' }).hasAttribute('checked')).toBe(true)
    expect(getByRole('radio', { name: 'Produktteam' }).hasAttribute('checked')).toBe(false)
  })

  it('sends it as the visitor and goes back to Teamoversikt', async () => {
    const posted = stubCms()

    const res = await post(filledIn)

    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/organisering/team?tilbakemelding=sendt')
    const [[url, init]] = posted()
    expect(String(url)).toBe('http://localhost:3000/api/tilbakemeldinger')
    expect(new Headers(init?.headers).get('authorization')).toBe('JWT visitor-token')
    expect(JSON.parse(String(init?.body))).toMatchObject({
      category: 'nytt-team',
      text: 'Nytt team: Team Datadeling',
      page: '/organisering/team',
      newTeam: {
        name: 'Team Datadeling',
        owner: 4,
        members: [12, 4],
        teamType: 1,
        userGroups: ['innbyggarar', 'naeringslivet'],
        description: 'Deler data',
      },
    })
  })

  it.each([
    ['name', filledIn.filter(([field]) => field !== 'name')],
    ['teameier', filledIn.filter(([field]) => field !== 'owner')],
    ['user group', filledIn.filter(([field]) => field !== 'userGroups')],
  ])('refuses it without a %s, without asking the CMS to save it', async (_, form) => {
    const posted = stubCms()

    const res = await post(form)

    expect(res.status).toBe(400)
    expect(parse(await res.text()).getByRole('alert').textContent).toContain('velg minst én brukergruppe')
    expect(posted()).toEqual([])
  })

  it('says so when the CMS refuses it', async () => {
    stubCms(() => json({ errors: [{ message: 'Nei' }] }, 400))

    const res = await post(filledIn)

    expect(res.status).toBe(400)
    expect(parse(await res.text()).getByRole('alert').textContent).toContain('ble ikke sendt')
  })

  it('has no page of its own', async () => {
    stubCms()

    const res = await render(Nytt, '/organisering/team/nytt')

    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/organisering/team')
  })
})
