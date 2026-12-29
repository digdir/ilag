import { OAuth2Server } from 'oauth2-mock-server'
import { getPayload, type Payload, type PayloadRequest, type ServerProps } from 'payload'
import { renderToStaticMarkup as render } from 'react-dom/server'
import config from '@/payload.config'

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { oidcEndpoints, providersEndpoint, safeRedirect } from '@/auth/oidc'
import { entra } from '@/auth/providers'
import { ProviderLoginButtons } from '@/components/ProviderLoginButtons'
import { webURL } from '@/urls'

// The Entra ID login (NF-02) against a mock OpenID provider, from the
// redirect to the provider to the Payload session cookie.

let payload: Payload
let provider: OAuth2Server
let claims: Record<string, unknown>

const prefix = `int-oidc-${Date.now()}`
const email = (n: number | string) => `${prefix}-${n}@example.com`
const tenant = 'test-tenant'

const savedEnv = { ...process.env }
const [loginEndpoint, callbackEndpoint] = oidcEndpoints(entra)

const request = (url: string, cookie?: string) =>
  ({
    payload,
    url,
    headers: new Headers(cookie ? { cookie } : {}),
  }) as unknown as PayloadRequest

const cookiesOf = (res: Response) => res.headers.getSetCookie().map((c) => c.split(';')[0]!)

const startLogin = (redirect: string, query = '') =>
  loginEndpoint!.handler(
    request(
      `${payload.config.serverURL}/api/brukere/oauth/entra/login?redirect=${encodeURIComponent(redirect)}${query}`,
    ),
  )

// Runs the whole flow and returns the callback's response.
async function logIn(redirect = `${webURL}/team`, tamper?: (cookie: string) => string, query = '') {
  const start = await startLogin(redirect, query)
  expect(start.status).toBe(302)
  const stateCookie = cookiesOf(start)[0]!

  // The mock provider "authenticates" at once and sends the browser back.
  const authorized = await fetch(start.headers.get('Location')!, { redirect: 'manual' })
  const callbackURL = authorized.headers.get('Location')!
  expect(callbackURL).toContain('/api/brukere/oauth/entra/callback?code=')

  return callbackEndpoint!.handler(request(callbackURL, tamper ? tamper(stateCookie) : stateCookie))
}

const sessionUser = async (res: Response) => {
  const token = cookiesOf(res).find((c) => c.startsWith('payload-token='))?.split('=')[1]
  if (!token) return null
  const { user } = await payload.auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })
  return user
}

describe('Login with Entra ID', () => {
  beforeAll(async () => {
    provider = new OAuth2Server()
    await provider.issuer.keys.generate('RS256')
    await provider.start(0, 'localhost')
    provider.service.on('beforeTokenSigning', (token) => Object.assign(token.payload, claims))

    process.env.ENTRA_ISSUER = provider.issuer.url!
    process.env.ENTRA_TENANT_ID = tenant
    process.env.ENTRA_CLIENT_ID = 'ilag-test'
    process.env.ENTRA_CLIENT_SECRET = 'test-secret'

    payload = await getPayload({ config: await config })
  })

  beforeEach(() => {
    claims = {
      tid: tenant,
      oid: `${prefix}-oid-1`,
      email: email(1),
      name: 'Nordmann, Kari',
      given_name: 'Kari',
      family_name: 'Nordmann',
    }
  })

  afterAll(async () => {
    process.env = savedEnv
    await provider.stop()
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
    await payload.delete({ collection: 'personer', where: { externalId: { like: prefix } } })
    await payload.delete({ collection: 'lokasjoner', where: { code: { like: prefix } } })
  })

  it('creates the user on the first login and sends them back with a session', async () => {
    const res = await logIn()

    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toBe(`${webURL}/team`)
    const user = await sessionUser(res)
    expect(user).toMatchObject({ email: email(1), firstName: 'Kari', lastName: 'Nordmann' })
    expect(user?.roles ?? []).toEqual([])
    expect(user?.identities).toMatchObject([{ provider: 'entra', subject: `${prefix}-oid-1` }])
  })

  it('sends them back to the path and query the login page asked for (NF-02)', async () => {
    const res = await logIn('/team?vis=alle')

    expect(res.headers.get('Location')).toBe(`${webURL}/team?vis=alle`)
  })

  it('sends them back to the admin panel from its login button', async () => {
    const button = render(ProviderLoginButtons({ i18n: { language: 'nb' }, payload } as unknown as ServerProps))
    const href = /href="([^"]+)"/.exec(button)![1]!.replaceAll('&amp;', '&')

    const res = await logIn(new URL(href, payload.config.serverURL).searchParams.get('redirect')!)

    expect(res.headers.get('Location')).toBe(`${payload.config.serverURL}/admin`)
  })

  it('finds the same user by oid when the email has changed', async () => {
    const first = await sessionUser(await logIn())
    claims.email = email('renamed')

    const second = await sessionUser(await logIn())

    expect(second?.id).toBe(first?.id)
    expect(second?.email).toBe(email('renamed'))
  })

  it('keeps the names when the provider stops sending them', async () => {
    await logIn()
    delete claims.given_name
    delete claims.family_name

    const user = await sessionUser(await logIn())

    expect(user).toMatchObject({ firstName: 'Kari', lastName: 'Nordmann' })
  })

  it('updates the names when they change in Entra ID', async () => {
    await logIn()
    claims.family_name = 'Hansen'

    const user = await sessionUser(await logIn())

    expect(user).toMatchObject({ firstName: 'Kari', lastName: 'Hansen' })
  })

  it('links an existing account with the same email, keeping its roles', async () => {
    const existing = await payload.create({
      collection: 'brukere',
      data: { email: email('admin'), password: 'test-password', roles: ['admin'] },
    })
    claims = { ...claims, oid: `${prefix}-oid-admin`, email: email('admin').toUpperCase() }

    const user = await sessionUser(await logIn())

    expect(user?.id).toBe(existing.id)
    expect(user?.roles).toEqual(['admin'])
  })

  it('TO-08: links the user to the active person with the same email', async () => {
    const { code } = await payload.create({
      collection: 'lokasjoner',
      data: { code: `${prefix}-LEI`, name: 'Leikanger' },
    })
    const person = (n: number, active: boolean) =>
      payload.create({
        collection: 'personer',
        data: {
          firstName: 'Kari',
          lastName: 'Nordmann',
          email: email('person'),
          externalId: `${prefix}-person-${n}`,
          employeeNumber: `${prefix}-${n}`,
          locationCode: code,
          isEmployee: true,
          active,
        },
      })
    // A contractor who became an employee: the old person is closed.
    await person(1, false)
    const current = await person(2, true)
    claims = { ...claims, oid: `${prefix}-oid-person`, email: email('person') }

    const user = await sessionUser(await logIn())

    const linked = user?.person
    expect(typeof linked === 'object' && linked ? linked.id : linked).toBe(current.id)
  })

  it('refuses accounts from another tenant', async () => {
    claims.tid = 'another-tenant'
    claims.oid = `${prefix}-oid-other`

    const res = await logIn()

    expect(res.headers.get('Location')).toBe(`${webURL}/logg-inn?feil=entra`)
    expect(await sessionUser(res)).toBeNull()
    const { totalDocs } = await payload.count({
      collection: 'brukere',
      where: { 'identities.subject': { equals: `${prefix}-oid-other` } },
    })
    expect(totalDocs).toBe(0)
  })

  it('refuses a callback whose state cookie was tampered with', async () => {
    // Changes the signed data, as if someone swapped in their own state.
    const res = await logIn(undefined, (cookie) => cookie.replace('=', '=x'))

    expect(res.headers.get('Location')).toBe(`${webURL}/logg-inn?feil=entra`)
    expect(await sessionUser(res)).toBeNull()
  })

  describe('silent login (NF-02)', () => {
    it('tells the login page to try Entra ID without asking', async () => {
      const res = await providersEndpoint([entra]).handler(request(`${payload.config.serverURL}/api/brukere/oauth/providers`))

      expect(await res.json()).toEqual({ providers: [{ id: 'entra', label: 'Digdir-bruker', silent: true }] })
    })

    it('asks Entra ID not to show anything, and only when asked to', async () => {
      const silent = new URL((await startLogin(`${webURL}/team`, '&silent')).headers.get('Location')!)
      const normal = new URL((await startLogin(`${webURL}/team`)).headers.get('Location')!)

      expect(silent.searchParams.get('prompt')).toBe('none')
      expect(normal.searchParams.has('prompt')).toBe(false)
    })

    it('logs in someone already signed in with Entra ID, as usual', async () => {
      const res = await logIn(`${webURL}/team`, undefined, '&silent')

      expect(res.headers.get('Location')).toBe(`${webURL}/team`)
      expect(await sessionUser(res)).toMatchObject({ email: email(1) })
    })

    // Entra ID answers to the callback with an error instead of a code.
    const answer = async (error: string, { silent = true, state }: { silent?: boolean; state?: string } = {}) => {
      const start = await startLogin(`${webURL}/team?vis=alle`, silent ? '&silent' : '')
      const sent = new URL(start.headers.get('Location')!).searchParams.get('state')!
      const params = new URLSearchParams({ error, state: state ?? sent })
      return callbackEndpoint!.handler(
        request(`${payload.config.serverURL}/api/brukere/oauth/entra/callback?${params}`, cookiesOf(start)[0]),
      )
    }

    it('sends someone who has to sign in to the login page, without an error, on the way to their page', async () => {
      for (const error of ['login_required', 'interaction_required', 'consent_required', 'account_selection_required']) {
        const res = await answer(error)

        expect(res.headers.get('Location'), error).toBe(
          `${webURL}/logg-inn?redirect=${encodeURIComponent('/team?vis=alle')}`,
        )
        expect(cookiesOf(res)).toEqual(['ilag-oauth-entra='])
      }
    })

    it('reports other errors as a failed login', async () => {
      const res = await answer('server_error')

      expect(res.headers.get('Location')).toBe(`${webURL}/logg-inn?feil=entra`)
    })

    it('reports a login that was not silent as failed, whatever the error', async () => {
      const res = await answer('login_required', { silent: false })

      expect(res.headers.get('Location')).toBe(`${webURL}/logg-inn?feil=entra`)
    })

    it('reports an answer for another login as failed', async () => {
      const res = await answer('login_required', { state: 'someone-elses' })

      expect(res.headers.get('Location')).toBe(`${webURL}/logg-inn?feil=entra`)
    })
  })

  it('only redirects to the CMS or the web frontend after login', () => {
    expect(safeRedirect('/folk?enhet=1', payload)).toBe(`${webURL}/folk?enhet=1`)
    expect(safeRedirect(`${payload.config.serverURL}/admin`, payload)).toBe(`${payload.config.serverURL}/admin`)
    expect(safeRedirect(`${webURL}/folk`, payload)).toBe(`${webURL}/folk`)
    expect(safeRedirect('https://evil.example/', payload)).toBe(`${webURL}/`)
    for (const target of ['//evil.example/', '/\\evil.example/', '/\t/evil.example/', 'javascript:alert(1)']) {
      expect(safeRedirect(target, payload), target).toBe(`${webURL}/`)
    }
  })

  it('is off when Entra ID is not configured', async () => {
    delete process.env.ENTRA_CLIENT_SECRET
    try {
      const res = await loginEndpoint!.handler(request(`${payload.config.serverURL}/api/brukere/oauth/entra/login`))
      expect(res.status).toBe(404)
    } finally {
      process.env.ENTRA_CLIENT_SECRET = 'test-secret'
    }
  })
})
