import { OAuth2Server } from 'oauth2-mock-server'
import { getPayload, type Payload, type PayloadRequest } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { oidcEndpoints } from '@/auth/oidc'
import { entra } from '@/auth/providers'

// The Entra ID login where the CMS and the frontend share a public address
// behind a proxy, as in tt02 and production. The frontend's server sees itself
// as http://localhost:4321 there, so it can only say which path to return to.

const publicURL = 'https://ilag.example.no'
// Before the imports, since src/urls.ts reads these when it is loaded.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SERVER_URL = 'https://ilag.example.no'
  process.env.PUBLIC_WEB_URL = 'https://ilag.example.no'
})

const id = `int-oidc-proxy-${Date.now()}`
const email = `${id}@example.com`
const [loginEndpoint, callbackEndpoint] = oidcEndpoints(entra)

let payload: Payload
let provider: OAuth2Server

const request = (url: string, cookie = '') =>
  ({ payload, url, headers: new Headers({ cookie }) }) as unknown as PayloadRequest

const startLogin = async (redirect: string) => {
  const params = `redirect=${encodeURIComponent(redirect)}&silent`
  const res = await loginEndpoint!.handler(request(`${publicURL}/api/brukere/oauth/entra/login?${params}`))
  return { location: res.headers.get('Location')!, cookie: res.headers.getSetCookie()[0]!.split(';')[0]! }
}

describe('Login with Entra ID behind a proxy (NF-02)', () => {
  beforeAll(async () => {
    provider = new OAuth2Server()
    await provider.issuer.keys.generate('RS256')
    await provider.start(0, 'localhost')
    provider.service.on('beforeTokenSigning', (token) =>
      Object.assign(token.payload, { tid: 'test-tenant', oid: id, email }),
    )
    vi.stubEnv('ENTRA_ISSUER', provider.issuer.url!)
    vi.stubEnv('ENTRA_TENANT_ID', 'test-tenant')
    vi.stubEnv('ENTRA_CLIENT_ID', 'ilag-test')
    vi.stubEnv('ENTRA_CLIENT_SECRET', 'test-secret')
    payload = await getPayload({ config: await config })
  })

  afterAll(async () => {
    vi.unstubAllEnvs()
    await provider.stop()
    await payload.delete({ collection: 'brukere', where: { email: { equals: email } } })
  })

  it('returns to the page they opened, at the public address', async () => {
    const { location, cookie } = await startLogin('/folk?enhet=1')
    const authorized = await fetch(location, { redirect: 'manual' })

    const res = await callbackEndpoint!.handler(request(authorized.headers.get('Location')!, cookie))

    expect(res.headers.get('Location')).toBe(`${publicURL}/folk?enhet=1`)
    expect(res.headers.getSetCookie().join()).toContain('payload-token=')
  })

  it('gives the login page a path it recognizes as its own when Entra ID has to ask', async () => {
    const { location, cookie } = await startLogin('/folk?enhet=1')
    const params = new URLSearchParams({
      error: 'login_required',
      state: new URL(location).searchParams.get('state')!,
    })

    const res = await callbackEndpoint!.handler(
      request(`${publicURL}/api/brukere/oauth/entra/callback?${params}`, cookie),
    )

    expect(res.headers.get('Location')).toBe(`${publicURL}/logg-inn?redirect=%2Ffolk%3Fenhet%3D1`)
  })
})
