import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import MeldFra from '../src/pages/meld-fra.astro'
import SiteFooter from '../src/components/SiteFooter.astro'
import { parse } from './dom'
import { cookie, json } from './teams'

const render = async (path: string, form?: Record<string, string>) => {
  const container = await AstroContainer.create()
  return container.renderToResponse(MeldFra, {
    request: new Request(new URL(path, 'http://localhost:4321'), {
      headers: { cookie },
      ...(form && { method: 'POST', body: new URLSearchParams(form) }),
    }),
  })
}

const post = (side: string, form: Record<string, string>) =>
  render(`/meld-fra?${new URLSearchParams({ side, tittel: 'Team Skjemabygger — ilag' })}`, form)

describe('report an error page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const footer = async (url: string, signedIn = true) => {
    const container = await AstroContainer.create()
    return container.renderToString(SiteFooter, {
      props: { signedIn, url: new URL(url, 'http://localhost:4321'), title: 'Team Skjemabygger — ilag' },
    })
  }

  it('TB-01: opens the form in a dialog from the footer, about the page the visitor is on', async () => {
    const html = await footer('/organisering/team/7')
    expect(html).toMatch(/<button[^>]*command="show-modal"[^>]*commandfor="meld-fra"/)
    expect(html).toMatch(/<dialog[^>]*id="meld-fra"/)
    expect(html).toContain('action="/meld-fra?side=%2Forganisering%2Fteam%2F7&amp;tittel=Team+Skjemabygger"')
    expect(html).toContain('teameier og teamleder for teamet')
    // The footer's own thanks is for coming back after a post without JavaScript.
    expect(html.slice(0, html.indexOf('<dialog'))).not.toContain('Takk!')
  })

  it('TB-01: has the thanks ready in the dialog, hidden until the form is sent, with a close button', async () => {
    const html = await footer('/organisering/team/7')
    const thanks = html.slice(html.indexOf('data-step="thanks"'), html.indexOf('</dialog>'))
    expect(html).toMatch(/data-step="thanks"[^>]*hidden/)
    expect(thanks).toContain('Takk! Tilbakemeldingen er sendt til teameier og teamleder for teamet.')
    expect(thanks).toMatch(/<button[^>]*command="close"[^>]*commandfor="meld-fra"[^>]*>\s*Lukk/)
  })

  it('TB-01: thanks the visitor when they come back, and offers nothing before login', async () => {
    expect(await footer('/organisering/team/7?tilbakemelding=sendt')).toContain(
      'Takk! Tilbakemeldingen er sendt til teameier og teamleder for teamet.',
    )
    expect(await footer('/logg-inn', false)).not.toContain('meld-fra')
  })

  it('TB-02: says who gets feedback on a team, and offers the categories', async () => {
    const html = await (await render(`/meld-fra?${new URLSearchParams({ side: '/organisering/team/7', tittel: 'Team Skjemabygger — ilag' })}`)).text()
    expect(html).toContain('Team Skjemabygger')
    expect(html).toContain('teameier og teamleder for teamet')
    for (const label of ['Faktafeil', 'Utdatert', 'Uklart', 'Mangler', 'Annet']) expect(html).toContain(label)
  })

  it('TB-06: offers membership in the form on a team page, and nowhere else', async () => {
    const team = await footer('/organisering/team/7')
    expect(team).toMatch(/<input[^>]*value="medlemskap"[^>]*>\s*Medlemskap/)
    // Unchecked, and before «Annet».
    expect(team).not.toMatch(/value="medlemskap"[^>]*checked/)
    expect(team.indexOf('Medlemskap')).toBeLessThan(team.indexOf('Annet'))

    for (const page of ['/organisering/linjeorganisasjon/3', '/organisering/team', '/']) {
      expect(await footer(page)).not.toContain('medlemskap')
    }
  })

  it('TB-06: sends a report on membership from the form to the team, anonymous unless the visitor may be contacted', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => json({ doc: { id: 1 } }, 201))
    vi.stubGlobal('fetch', fetchMock)

    const res = await post('/organisering/team/7', { category: 'medlemskap', text: 'Kari mangler i teamet' })

    expect(res.status).toBe(303)
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toMatchObject({
      category: 'medlemskap',
      team: 7,
      contactMe: false,
    })
  })

  it('TB-06: refuses a report on membership about a page that is not a team, without asking the CMS', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)

    const res = await post('/organisering/linjeorganisasjon/3', { category: 'medlemskap', text: 'Ikke med' })

    expect(res.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('TB-06: keeps the membership category checked when the CMS refuses it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ errors: [{ message: 'Nei' }] }, 400)))

    const res = await post('/organisering/team/7', { category: 'medlemskap', text: 'Ola mangler' })

    expect(res.status).toBe(400)
    expect(await res.text()).toMatch(/value="medlemskap"[^>]*checked/)
  })

  it('TB-07: leaves new teams to the form on Teamoversikt', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)

    expect(await footer('/organisering/team')).not.toContain('nytt-team')
    const res = await post('/organisering/team', { category: 'nytt-team', text: 'Hei' })

    expect(res.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuses a category that does not exist without asking the CMS', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)

    const res = await post('/organisering/team/7', { category: 'tull', text: 'Hei' })

    expect(res.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('TB-01, TB-02: sends the feedback as the visitor, with the team the page is about', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => json({ doc: { id: 1 } }, 201))
    vi.stubGlobal('fetch', fetchMock)

    const res = await post('/organisering/team/7', { category: 'uklart', text: ' Feil leder ', contactMe: 'on' })

    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/organisering/team/7?tilbakemelding=sendt')
    const [url, init] = fetchMock.mock.calls[0]!
    expect(String(url)).toBe('http://localhost:3000/api/tilbakemeldinger')
    expect(new Headers(init?.headers).get('authorization')).toBe('JWT visitor-token')
    expect(JSON.parse(String(init?.body))).toMatchObject({
      category: 'uklart',
      text: 'Feil leder',
      page: '/organisering/team/7',
      contactMe: true,
      team: 7,
    })
  })

  it('TB-02: sends feedback on other pages to the administrators, and never to another site', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => json({ doc: { id: 1 } }, 201))
    vi.stubGlobal('fetch', fetchMock)

    await post('https://evil.example/organisering/team/7', { category: 'annet', text: 'Hei' })

    const body = JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))
    expect(body).toMatchObject({ page: '/', contactMe: false })
    expect(body.team).toBeUndefined()
  })

  it('keeps what was typed when the CMS refuses it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ errors: [{ message: 'Nei' }] }, 400)))

    const res = await post('/organisering/linjeorganisasjon/3', { category: 'mangler', text: 'Mangler leder' })

    expect(res.status).toBe(400)
    const html = await res.text()
    expect(html).toContain('ble ikke sendt')
    expect(html).toContain('Mangler leder</textarea>')
    expect(html).toMatch(/value="mangler"[^>]*checked/)
  })

  it('refuses an empty description without asking the CMS', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)

    const res = await post('/', { category: 'annet', text: '   ' })

    expect(res.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('says under the field what is missing, instead of an alert at the top', async () => {
    vi.stubGlobal('fetch', vi.fn())

    const { getByRole, queryByRole } = parse(await (await post('/', { category: 'annet', text: '   ' })).text())

    const text = getByRole('textbox', { name: 'Beskriv kort hva som er feil' })
    expect(text.parentElement!.querySelector('[data-field="validation"]:not([hidden])')!.textContent).toBe(
      'Beskriv kort hva som er feil.',
    )
    expect(getByRole('group', { name: 'Hva gjelder det?' }).querySelector('[data-field="validation"]')!.hasAttribute('hidden')).toBe(true)
    expect(queryByRole('alert')).toBeNull()
  })

  it('never disables the send button', async () => {
    const { getByRole } = parse(await footer('/organisering/team/7'))

    expect(getByRole('button', { name: 'Send tilbakemelding', hidden: true }).hasAttribute('disabled')).toBe(false)
  })
})
