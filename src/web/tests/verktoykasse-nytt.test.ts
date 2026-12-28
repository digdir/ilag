import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Nytt from '../src/pages/verktoy/verktoykasse/nytt.astro'
import Toolbox from '../src/pages/verktoy/verktoykasse/index.astro'
import { parse } from './dom'
import { cookie, json } from './teams'

// Reporting a new tool from Verktøykassen (TB-08).

/** A CMS that has no tools, and answers `created` to a new report. */
const stubCms = (created = () => json({ doc: { id: 1 } }, 201)) => {
  const fetchMock = vi.fn(async (_input: string, init?: RequestInit) =>
    init?.method === 'POST' ? created() : json({ docs: [] }),
  )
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

const post = (form: string[][]) => render(Nytt, '/verktoy/verktoykasse/nytt', form)

const filledIn = [
  ['toolType', 'verktoy'],
  ['name', ' Miro '],
  ['description', 'Digital tavle'],
  ['responsible', '16'],
  ['linkLabel', ' Kom i gang '],
  ['url', 'https://miro.com'],
]

describe('report a new tool (TB-08)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens the form in a dialog from Verktøykassen, also when there are no tools', async () => {
    stubCms()
    const { container, getByRole } = parse(await (await render(Toolbox, '/verktoy/verktoykasse')).text())

    const button = getByRole('button', { name: 'Meld fra om nytt verktøy' })
    expect(button.getAttribute('command')).toBe('show-modal')
    const dialog = container.querySelector(`dialog#${button.getAttribute('commandfor')}`)!
    expect(dialog.querySelector('form')!.getAttribute('action')).toBe('/verktoy/verktoykasse/nytt')
    expect(dialog.textContent).toContain('Navnet ditt sendes med')
    expect(dialog.textContent).toContain('administratorene og redaktørene i ilag')
  })

  it('requires only the name, and starts at «Vet ikke»', async () => {
    stubCms()
    const { container } = parse(await (await render(Toolbox, '/verktoy/verktoykasse')).text())
    const { getByLabelText, getByRole } = parse(container.querySelector('dialog#nytt-verktoy')!.innerHTML)

    expect(getByLabelText('Navn på verktøyet (må fylles ut)').hasAttribute('required')).toBe(true)
    for (const label of ['Kort beskrivelse', 'Foreslått ansvarlig', 'Tekst', 'Lenke']) {
      expect(getByLabelText(label).hasAttribute('required')).toBe(false)
    }
    expect(getByRole('group', { name: 'Ressurser og maler' })).toBeTruthy()
    expect(getByLabelText('Lenke').getAttribute('type')).toBe('url')
    expect(getByRole('radio', { name: 'Vet ikke' }).hasAttribute('checked')).toBe(true)
    for (const type of ['Mal', 'Metode', 'Veileder', 'Verktøy']) {
      expect(getByRole('radio', { name: type }).hasAttribute('checked')).toBe(false)
    }
  })

  it('sends it as the visitor and goes back to Verktøykassen', async () => {
    const posted = stubCms()

    const res = await post(filledIn)

    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/verktoy/verktoykasse?tilbakemelding=sendt')
    const [[url, init]] = posted()
    expect(String(url)).toBe('http://localhost:3000/api/tilbakemeldinger')
    expect(new Headers(init?.headers).get('authorization')).toBe('JWT visitor-token')
    expect(JSON.parse(String(init?.body))).toMatchObject({
      category: 'nytt-verktoy',
      text: 'Nytt verktøy: Miro',
      page: '/verktoy/verktoykasse',
      newTool: {
        name: 'Miro',
        toolType: 'verktoy',
        description: 'Digital tavle',
        responsible: 16,
        linkLabel: 'Kom i gang',
        url: 'https://miro.com',
      },
    })
  })

  it('sends only the name when nothing else is filled in, and leaves out a type it does not know', async () => {
    const posted = stubCms()

    await post([['toolType', 'toString'], ['name', 'Miro'], ['description', ' '], ['linkLabel', ' '], ['url', '']])

    const { newTool } = JSON.parse(String(posted()[0][1]?.body))
    expect(newTool).toEqual({ name: 'Miro' })
  })

  it.each([
    ['without a name', filledIn.filter(([field]) => field !== 'name'), 'navnet på verktøyet'],
    ['with a link that is not http(s)', [['name', 'Miro'], ['url', 'javascript:alert(1)']], 'https://'],
    ['with a text but no link', [['name', 'Miro'], ['linkLabel', 'Kom i gang']], 'lenken som teksten hører til'],
  ])('refuses it %s, without asking the CMS to save it', async (_, form, message) => {
    const posted = stubCms()

    const res = await post(form)

    expect(res.status).toBe(400)
    expect(parse(await res.text()).getByRole('alert').textContent).toContain(message)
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

    const res = await render(Nytt, '/verktoy/verktoykasse/nytt')

    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/verktoy/verktoykasse')
  })
})
