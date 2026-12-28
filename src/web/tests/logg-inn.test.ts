import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import LoggInn from '../src/pages/logg-inn/index.astro'
import { parse } from './dom'

const providers = (list: unknown[]) => Response.json({ providers: list })
const entra = { id: 'entra', label: 'Digdir-bruker' }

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

// The CMS's answers: the providers, and a password login that succeeds or not.
const cms = (list: unknown[], { loginStatus = 200 } = {}) =>
  vi.fn<typeof fetch>(async (url) =>
    String(url).endsWith('/login')
      ? Response.json({}, { status: loginStatus, headers: { 'Set-Cookie': 'payload-token=abc; Path=/; HttpOnly' } })
      : providers(list),
  )

describe('login page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('offers the Digdir account, coming back to where the user was going (NF-02, ADR-0017)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => providers([entra])))

    const { getByRole, getByText } = parse(await (await render('/logg-inn?redirect=%2Fteam')).text())

    expect(getByRole('heading', { level: 1, name: 'Logg inn i ilag' })).toBeTruthy()
    expect(getByRole('link', { name: 'Logg inn med Digdir-bruker' }).getAttribute('href')).toBe(
      'http://localhost:3000/api/brukere/oauth/entra/login?redirect=http%3A%2F%2Flocalhost%3A4321%2Fteam',
    )
    expect(getByText(/den samme som du logger inn på PC-en, Teams og Outlook med/)).toBeTruthy()
  })

  it('has no breadcrumbs, since there is nowhere to go back to before logging in', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => providers([entra])))

    const { queryByRole } = parse(await (await render('/logg-inn')).text())

    expect(queryByRole('navigation', { name: 'Du er her:' })).toBeNull()
  })

  it('sends those who cannot log in to operations, not to a password form (NF-12, ADR-0017)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => providers([entra])))

    const { getByRole, queryByLabelText } = parse(await (await render('/logg-inn')).text())

    expect(getByRole('link', { name: 'drift@digdir.no' }).getAttribute('href')).toBe('mailto:drift@digdir.no')
    expect(queryByLabelText('Passord')).toBeNull()
    expect(queryByLabelText('E-post')).toBeNull()
  })

  it('does not log in with a password posted here when a provider is configured (ADR-0017)', async () => {
    const fetchMock = cms([entra])
    vi.stubGlobal('fetch', fetchMock)

    const res = await postLogin('/logg-inn')

    expect(res.status).toBe(200)
    expect(fetchMock.mock.calls.map(([url]) => String(url))).not.toContain('http://localhost:3000/api/brukere/login')
  })

  describe('silent login with Entra ID (NF-02)', () => {
    const silentEntra = () => vi.stubGlobal('fetch', vi.fn(async () => providers([{ ...entra, silent: true }])))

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
      const { getByRole, queryByRole } = parse(await res.text())
      expect(getByRole('link', { name: 'Logg inn med Digdir-bruker' })).toBeTruthy()
      expect(queryByRole('alert')).toBeNull()
    })

    it('shows the page after logging out, instead of logging straight back in', async () => {
      silentEntra()

      const res = await render('/logg-inn', { headers: { cookie: 'ilag-utlogget=1' } })

      expect(res.status).toBe(200)
      expect(parse(await res.text()).getByRole('link', { name: 'Logg inn med Digdir-bruker' })).toBeTruthy()
    })

    it('shows the page, what went wrong and whom to contact after a failed login (ADR-0017)', async () => {
      silentEntra()

      const res = await render('/logg-inn?feil=entra')

      expect(res.status).toBe(200)
      const { getByRole, queryByLabelText } = parse(await res.text())
      const alert = getByRole('alert')
      expect(alert.textContent).toContain('Innloggingen mislyktes')
      expect(alert.textContent).toContain('drift@digdir.no')
      expect(alert.closest('.ds-alert')?.getAttribute('data-color')).toBe('danger')
      expect(getByRole('link', { name: 'Logg inn med Digdir-bruker' })).toBeTruthy()
      expect(queryByLabelText('Passord')).toBeNull()
    })

    it('leaves providers that are not tried silently to a button', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => providers([{ id: 'ansattporten', label: 'Ansattporten' }])))

      const res = await render('/logg-inn')

      expect(res.status).toBe(200)
      expect(parse(await res.text()).getByRole('link', { name: 'Logg inn med Ansattporten' })).toBeTruthy()
    })
  })

  describe('without any provider, as in local development (NF-12, ADR-0017)', () => {
    it('offers email and password', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => providers([])))

      const { getByLabelText, queryByRole } = parse(await (await render('/logg-inn')).text())

      expect(getByLabelText('E-post')).toBeTruthy()
      expect(getByLabelText('Passord').getAttribute('type')).toBe('password')
      expect(queryByRole('link', { name: /Logg inn med/ })).toBeNull()
    })

    it('offers email and password when the CMS cannot list the providers', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => Response.json({}, { status: 500 })))

      expect(parse(await (await render('/logg-inn')).text()).getByLabelText('Passord')).toBeTruthy()
    })

    it('passes the session cookie on after a password login', async () => {
      const fetchMock = cms([])
      vi.stubGlobal('fetch', fetchMock)

      const res = await postLogin('/logg-inn?redirect=%2Fteam')

      expect(fetchMock.mock.calls.map(([url]) => String(url))).toContain('http://localhost:3000/api/brukere/login')
      expect(res.status).toBe(303)
      expect(res.headers.get('Location')).toBe('/team')
      expect(res.headers.getSetCookie()).toEqual(['payload-token=abc; Path=/; HttpOnly'])
    })

    it('says so when the password is wrong', async () => {
      vi.stubGlobal('fetch', cms([], { loginStatus: 401 }))

      const res = await postLogin('/logg-inn')

      expect(res.status).toBe(401)
      expect(parse(await res.text()).getByRole('alert').textContent).toContain('Feil e-post eller passord')
    })
  })
})
