import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { feedbackSubject } from '../src/lib/feedback'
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
    expect(html).toContain('administratorene i ilag')
    // The footer's own thanks is for coming back after a post without JavaScript.
    expect(html.slice(0, html.indexOf('<dialog'))).not.toContain('Takk!')
  })

  it('TB-01: has the thanks ready in the dialog, hidden until the form is sent, with a close button', async () => {
    const html = await footer('/organisering/team/7')
    const thanks = html.slice(html.indexOf('data-step="thanks"'), html.indexOf('</dialog>'))
    expect(html).toMatch(/data-step="thanks"[^>]*hidden/)
    expect(thanks).toContain('Takk! Tilbakemeldingen er sendt til administratorene i ilag.')
    expect(thanks).toMatch(/<button[^>]*command="close"[^>]*commandfor="meld-fra"[^>]*>\s*Lukk/)
  })

  it('TB-01: thanks the visitor when they come back, and offers nothing before login', async () => {
    expect(await footer('/organisering/team/7?tilbakemelding=sendt')).toContain(
      'Takk! Tilbakemeldingen er sendt til administratorene i ilag.',
    )
    expect(await footer('/organisering/team/7?tilbakemelding=medlemskap-sendt')).toContain(
      'Takk! Tilbakemeldingen er sendt til teameier og teamleder for teamet.',
    )
    expect(await footer('/logg-inn', false)).not.toContain('meld-fra')
  })

  it('TB-02: says that feedback on a team goes to the administrators, and asks what it is about in a text box', async () => {
    const html = await (await render(`/meld-fra?${new URLSearchParams({ side: '/organisering/team/7', tittel: 'Team Skjemabygger — ilag' })}`)).text()
    expect(html).toContain('Team Skjemabygger')
    expect(html).toContain('administratorene i ilag')
    const { getByRole, queryByRole } = parse(html)
    expect(getByRole('textbox', { name: 'Hva vil du gi tilbakemelding om?' }).hasAttribute('required')).toBe(true)
    expect(queryByRole('radio')).toBeNull()
  })

  it('TB-01: stores the team or unit with feedback on its mandate page', () => {
    expect(feedbackSubject('/organisering/team/7/mandat')).toEqual(feedbackSubject('/organisering/team/7'))
    expect(feedbackSubject('/organisering/linjeorganisasjon/2/mandat')).toEqual(feedbackSubject('/organisering/linjeorganisasjon/2'))
    expect(feedbackSubject('/organisering/team/7/mandat').team).toBe(7)
    expect(feedbackSubject('/organisering/linjeorganisasjon/2/mandat').unit).toBe(2)
  })

  it('TB-06: sends a report on membership without a subject, in its own category', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => json({ doc: { id: 1 } }, 201))
    vi.stubGlobal('fetch', fetchMock)

    const res = await post('/organisering/team/7', { category: 'medlemskap', text: 'Kari er ikke med', contactMe: 'on' })

    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/organisering/team/7?tilbakemelding=medlemskap-sendt')
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toMatchObject({
      category: 'medlemskap',
      team: 7,
      contactMe: true,
    })
  })

  it('TB-06: refuses a report on membership about a page that is not a team, without asking the CMS', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)

    const res = await post('/organisering/linjeorganisasjon/3', { category: 'medlemskap', text: 'Ikke med' })

    expect(res.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('TB-06: keeps the membership category when the CMS refuses it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ errors: [{ message: 'Nei' }] }, 400)))

    const res = await post('/organisering/team/7', { category: 'medlemskap', text: 'Ola mangler' })

    expect(res.status).toBe(400)
    const html = await res.text()
    expect(html).toMatch(/<input[^>]*type="hidden"[^>]*value="medlemskap"/)
    expect(html).toContain('Går til: teameier og teamleder for teamet')
    expect(parse(html).queryByRole('textbox', { name: 'Hva vil du gi tilbakemelding om?' })).toBeNull()
  })

  it.each(['nytt-team', 'nytt-verktoy', 'tull'])('TB-01: sends feedback as general, whatever category is posted (%s)', async (category) => {
    const fetchMock = vi.fn<typeof fetch>(async () => json({ doc: { id: 1 } }, 201))
    vi.stubGlobal('fetch', fetchMock)

    await post('/organisering/team', { category, subject: 'Teamtyper', text: 'Hei' })

    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toMatchObject({ category: 'annet', subject: 'Teamtyper' })
  })

  it('TB-01, TB-02: sends the feedback as the visitor, with the team the page is about', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => json({ doc: { id: 1 } }, 201))
    vi.stubGlobal('fetch', fetchMock)

    const res = await post('/organisering/team/7', { subject: ' Lederen ', text: ' Feil leder ', contactMe: 'on' })

    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/organisering/team/7?tilbakemelding=sendt')
    const [url, init] = fetchMock.mock.calls[0]!
    expect(String(url)).toBe('http://localhost:3000/api/tilbakemeldinger')
    expect(new Headers(init?.headers).get('authorization')).toBe('JWT visitor-token')
    expect(JSON.parse(String(init?.body))).toMatchObject({
      category: 'annet',
      subject: 'Lederen',
      text: 'Feil leder',
      page: '/organisering/team/7',
      contactMe: true,
      team: 7,
    })
  })

  it('TB-01: stores no team with feedback on other pages, and never sends it to another site', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => json({ doc: { id: 1 } }, 201))
    vi.stubGlobal('fetch', fetchMock)

    await post('https://evil.example/organisering/team/7', { subject: 'Forsiden', text: 'Hei' })

    const body = JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))
    expect(body).toMatchObject({ page: '/', contactMe: false })
    expect(body.team).toBeUndefined()
  })

  it('TB-01: goes back to a page on this site after sending, never to another', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ doc: { id: 1 } }, 201)))
    const sent = async (side: string) =>
      (await post(side, { subject: 'Siden', text: 'Hei' })).headers.get('Location')

    expect(await sent('/organisering/team/7')).toBe('/organisering/team/7?tilbakemelding=sendt')
    expect(await sent('/.//evil.example')).toBe('/?tilbakemelding=sendt')
  })

  it('keeps what was typed when the CMS refuses it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ errors: [{ message: 'Nei' }] }, 400)))

    const res = await post('/organisering/linjeorganisasjon/3', { subject: 'Enheten', text: 'Mangler leder' })

    expect(res.status).toBe(400)
    const html = await res.text()
    expect(html).toContain('ble ikke sendt')
    expect(html).toContain('Mangler leder</textarea>')
    expect(html).toMatch(/name="subject"[^>]*value="Enheten"/)
  })

  it.each([
    ['description', { subject: 'Forsiden', text: '   ' }],
    ['subject', { subject: '   ', text: 'Hei' }],
  ])('refuses an empty %s without asking the CMS', async (_, form) => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)

    const res = await post('/', form)

    expect(res.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('says under the field what is missing, instead of an alert at the top', async () => {
    vi.stubGlobal('fetch', vi.fn())

    const { getByRole, queryByRole } = parse(await (await post('/', { subject: 'Forsiden', text: '   ' })).text())

    const text = getByRole('textbox', { name: 'Beskriv kort hva som er feil' })
    expect(text.parentElement!.querySelector('[data-field="validation"]:not([hidden])')!.textContent).toBe(
      'Beskriv kort hva som er feil.',
    )
    expect(getByRole('textbox', { name: 'Hva vil du gi tilbakemelding om?' }).parentElement!.querySelector('[data-field="validation"]')!.hasAttribute('hidden')).toBe(true)
    expect(queryByRole('alert')).toBeNull()
  })

  it('never disables the send button', async () => {
    const { getByRole } = parse(await footer('/organisering/team/7'))

    expect(getByRole('button', { name: 'Send tilbakemelding', hidden: true }).hasAttribute('disabled')).toBe(false)
  })
})
