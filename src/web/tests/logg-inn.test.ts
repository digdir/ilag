import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import LoggInn from '../src/pages/logg-inn.astro'
import { parse } from './dom'

const providers = (list: unknown[]) => Response.json({ providers: list })

const render = async (path: string, init?: RequestInit) => {
  const container = await AstroContainer.create()
  return container.renderToResponse(LoggInn, {
    request: new Request(new URL(path, 'http://localhost:4321'), init),
  })
}

const postLogin = (path: string) =>
  render(path, {
    method: 'POST',
    body: new URLSearchParams({ email: 'kari@digdir.no', password: 'hemmelig' }),
  })

describe('login page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('offers Entra ID, coming back to where the user was going (NF-02)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => providers([{ id: 'entra', label: 'Entra ID' }])))

    const html = await (await render('/logg-inn?redirect=%2Fteam')).text()

    expect(html).toContain('Logg inn med Entra ID')
    expect(html).toContain(
      'http://localhost:3000/api/brukere/oauth/entra/login?redirect=http%3A%2F%2Flocalhost%3A4321%2Fteam',
    )
  })

  describe('silent login with Entra ID (NF-02)', () => {
    const silentEntra = () =>
      vi.stubGlobal('fetch', vi.fn(async () => providers([{ id: 'entra', label: 'Entra ID', silent: true }])))

    it('sends the visitor to Entra ID without asking, coming back to where they were going', async () => {
      silentEntra()

      const res = await render('/logg-inn?redirect=%2Fteam')

      expect(res.status).toBe(302)
      expect(res.headers.get('Location')).toBe(
        'http://localhost:3000/api/brukere/oauth/entra/login?redirect=http%3A%2F%2Flocalhost%3A4321%2Fteam&silent',
      )
      const [attempt] = res.headers.getSetCookie()
      expect(attempt).toMatch(/^ilag-stille-innlogging=1;/)
      expect(attempt).toContain('Path=/logg-inn')
      expect(attempt).toContain('Max-Age=60')
      expect(attempt).toContain('HttpOnly')
    })

    it('shows the page when a silent login was just tried, so it never goes round in circles', async () => {
      silentEntra()

      const res = await render('/logg-inn?redirect=%2Fteam', { headers: { cookie: 'ilag-stille-innlogging=1' } })

      expect(res.status).toBe(200)
      const html = await res.text()
      expect(html).toContain('Logg inn med Entra ID')
      expect(html).not.toContain('Innloggingen mislyktes')
    })

    it('shows the page after logging out, instead of logging straight back in', async () => {
      silentEntra()

      const res = await render('/logg-inn', { headers: { cookie: 'ilag-utlogget=1' } })

      expect(res.status).toBe(200)
      expect(await res.text()).toContain('Logg inn med Entra ID')
    })

    it('shows the page and what went wrong after a failed login (NF-12)', async () => {
      silentEntra()

      const res = await render('/logg-inn?feil=entra')

      expect(res.status).toBe(200)
      const html = await res.text()
      expect(html).toContain('Innloggingen mislyktes')
      expect(html).toContain('type="password"')
    })

    it('leaves providers that are not tried silently to a button', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => providers([{ id: 'ansattporten', label: 'Ansattporten' }])))

      const res = await render('/logg-inn')

      expect(res.status).toBe(200)
      expect(await res.text()).toContain('Logg inn med Ansattporten')
    })
  })

  it('still offers email and password when the CMS has no providers (NF-12)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => providers([])))

    const html = await (await render('/logg-inn')).text()

    expect(html).not.toContain('Entra ID')
    expect(html).toContain('type="password"')
  })

  it('has a message ready under each field for when it is left empty or wrong', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => providers([])))

    const { getByLabelText } = parse(await (await render('/logg-inn')).text())
    const message = (label: string) =>
      getByLabelText(label).parentElement!.querySelector<HTMLElement>('[data-field="validation"]')!.dataset

    expect(message('E-post')).toMatchObject({ missing: 'Skriv inn e-postadressen din.', invalid: expect.stringContaining('gyldig') })
    expect(message('Passord').missing).toBe('Skriv inn passordet ditt.')
  })

  it('passes the session cookie on after a password login', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json({}, { headers: { 'Set-Cookie': 'payload-token=abc; Path=/; HttpOnly' } }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await postLogin('/logg-inn?redirect=%2Fteam')

    expect(fetchMock.mock.calls[0]![0]).toBe('http://localhost:3000/api/brukere/login')
    expect(res.status).toBe(303)
    expect(res.headers.get('Location')).toBe('/team')
    expect(res.headers.getSetCookie()).toEqual(['payload-token=abc; Path=/; HttpOnly'])
  })

  it('only redirects within the site', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({}, { headers: { 'Set-Cookie': 'payload-token=abc' } })))

    for (const target of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '\\/evil.example',
      // Browsers drop tabs and newlines, which turns these into //evil.example.
      '/\t/evil.example',
      '/\n/evil.example',
      '/\r\n/evil.example',
      ' //evil.example',
      'javascript:alert(1)',
    ]) {
      const res = await postLogin(`/logg-inn?redirect=${encodeURIComponent(target)}`)
      expect(res.headers.get('Location'), JSON.stringify(target)).toBe('/')
    }
  })

  it('keeps the path, query and fragment of a target on the site', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({}, { headers: { 'Set-Cookie': 'payload-token=abc' } })))

    for (const [target, location] of [
      ['/team?vis=alle#ledere', '/team?vis=alle#ledere'],
      ['http://localhost:4321/folk', '/folk'],
      ['/a/../b', '/b'],
    ]) {
      const res = await postLogin(`/logg-inn?redirect=${encodeURIComponent(target!)}`)
      expect(res.headers.get('Location')).toBe(location)
    }
  })

  it('says so when the password is wrong', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/login') ? Response.json({}, { status: 401 }) : providers([]),
      ),
    )

    const res = await postLogin('/logg-inn')

    expect(res.status).toBe(401)
    expect(await res.text()).toContain('Feil e-post eller passord')
  })

  it('shows a failed login as a Designsystemet error alert', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => providers([])))

    const html = await (await render('/logg-inn?feil')).text()

    expect(html).toMatch(/<div class="ds-alert" data-color="danger" role="alert"[^>]*>\s*<p[^>]*>Innloggingen mislyktes/)
  })
})
