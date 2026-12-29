import { PayloadSDK } from '@payloadcms/sdk'

import type { Config, User } from './payload-types'

export * from './payload-types'
export { PayloadSDKError } from '@payloadcms/sdk'

/** Where the frontend's server reaches the CMS. Read at runtime, so one image serves every environment. */
export const CMS_URL = process.env.CMS_URL ?? 'http://localhost:3000'

/**
 * Payload's typed REST client, e.g.
 * sdk.find({ collection: 'team', depth: 2 }, { headers: authHeaders(cookie) }).
 * Without authHeaders the request is anonymous and access control refuses it.
 */
export const sdk = new PayloadSDK<Config>({
  baseURL: `${CMS_URL}/api`,
  // Looks fetch up on every call. The SDK otherwise keeps the fetch it finds
  // when it is created, and the tests' stubbed fetch would never be used.
  fetch: (...args) => fetch(...args),
})

export type PaginatedDocs<T> = {
  docs: T[]
  totalDocs: number
  page: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

/** Thin wrapper around the Payload REST API. */
export async function cmsFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${CMS_URL}/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })

  if (!res.ok) {
    throw new Error(`CMS ${res.status} ${res.statusText} on ${path}`)
  }

  return (await res.json()) as T
}

/**
 * Headers that make a request to the CMS on behalf of the visitor whose
 * cookies these are, so Payload's access control sees who is asking.
 *
 * Payload ignores its session cookie on server-to-server requests, which carry
 * no Origin or Sec-Fetch-Site header for its CSRF check, so the token goes in
 * the Authorization header instead.
 */
export function authHeaders(cookie: string | null): Record<string, string> {
  const token = cookie
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('payload-token='))
    ?.slice('payload-token='.length)
  return token ? { Authorization: `JWT ${token}` } : {}
}

/**
 * Fetch a page of documents from a collection, e.g.
 * find('personer', 'limit=10', { headers: authHeaders(cookie) }).
 */
export function find<T>(collection: string, query = '', init?: RequestInit): Promise<PaginatedDocs<T>> {
  return cmsFetch<PaginatedDocs<T>>(`/${collection}${query ? `?${query}` : ''}`, init)
}

/** The user a request's cookies belong to, or null if they aren't logged in. */
export async function currentUser(cookie: string | null): Promise<User | null> {
  const headers = authHeaders(cookie)
  if (!headers.Authorization) return null
  const { user } = await cmsFetch<{ user: User | null }>('/brukere/me', { headers })
  return user
}

export type LoginProvider = {
  id: string
  label: string
  /** Whether the login page tries it first without asking, see `providerLoginURL`. */
  silent?: boolean
}

/** The login providers configured in the CMS, besides email and password. */
export async function loginProviders(): Promise<LoginProvider[]> {
  const { providers } = await cmsFetch<{ providers: LoginProvider[] }>('/brukere/oauth/providers')
  return providers
}

/**
 * The CMS's URL for logging in with a provider and coming back to `redirect`,
 * a path on the frontend. The CMS knows the frontend's public address; behind a
 * proxy, the frontend itself doesn't.
 * With `silent`, the provider shows nothing: someone already signed in with it
 * comes straight back logged in, and anyone else lands on the login page.
 */
export const providerLoginURL = (provider: string, redirect: string, { silent = false } = {}) =>
  `${CMS_URL}/api/brukere/oauth/${provider}/login?redirect=${encodeURIComponent(redirect)}${silent ? '&silent' : ''}`

/**
 * Log in with email and password (NF-12). Returns the session cookies to pass
 * on to the browser, or null if Payload refused the login.
 */
export async function login(email: string, password: string): Promise<string[] | null> {
  const res = await fetch(`${CMS_URL}/api/brukere/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  return res.ok ? res.headers.getSetCookie() : null
}

/** End the session the cookie belongs to. Returns the cookies that clear it. */
export async function logout(cookie: string | null): Promise<string[]> {
  const res = await fetch(`${CMS_URL}/api/brukere/logout`, {
    method: 'POST',
    headers: authHeaders(cookie),
  })
  return res.headers.getSetCookie()
}
