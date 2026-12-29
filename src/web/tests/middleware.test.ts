import { afterEach, describe, expect, it, vi } from 'vitest'

import { onRequest } from '../src/middleware'

// NF-11: no page without a logged-in user.

const user = { id: 1, email: 'kari@digdir.no', firstName: 'Kari', lastName: 'Nordmann' }

const run = async (path: string, cookie?: string, headers: Record<string, string> = {}) => {
  const url = new URL(path, 'http://localhost:4321')
  const names = (cookie ?? '').split(';').map((c) => c.split('=')[0]!.trim())
  const context = {
    url,
    request: new Request(url, { headers: cookie ? { cookie, ...headers } : headers }),
    cookies: { has: (name: string) => names.includes(name), delete: vi.fn() },
    locals: {} as App.Locals,
    redirect: (location: string) =>
      new Response(null, { status: 302, headers: { Location: location } }),
  }
  const next = vi.fn(async () => new Response('page'))
  const response = (await onRequest(context as never, next)) as Response
  return { response, next, locals: context.locals, cookies: context.cookies }
}

const me = (body: unknown) =>
  vi.fn(async (..._args: unknown[]) => Response.json(body))

describe('middleware', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends visitors without a session to the login page, remembering where they were going', async () => {
    vi.stubGlobal('fetch', me({ user: null }))

    const { response, next } = await run('/team?vis=alle')

    expect(next).not.toHaveBeenCalled()
    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe('/logg-inn?redirect=%2Fteam%3Fvis%3Dalle')
  })

  it('asks the CMS who the session belongs to, and lets the user through', async () => {
    const fetchMock = me({ user })
    vi.stubGlobal('fetch', fetchMock)

    const { response, next, locals } = await run('/', 'other=1; payload-token=abc.def.ghi')

    expect(fetchMock.mock.calls[0]![0]).toBe('http://localhost:3000/api/brukere/me')
    expect((fetchMock.mock.calls[0]![1] as RequestInit).headers).toMatchObject({
      Authorization: 'JWT abc.def.ghi',
    })
    expect(next).toHaveBeenCalledOnce()
    expect(await response.text()).toBe('page')
    expect(locals.user).toEqual(user)
  })

  it('BG-06: starts reading the concepts before the page runs', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      Response.json(new URL(url).pathname === '/api/begreper' ? { docs: [] } : { user }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const { locals } = await run('/', 'payload-token=abc.def.ghi')

    expect(fetchMock.mock.calls.map(([url]) => new URL(url).pathname)).toContain('/api/begreper')
    expect(await locals.concepts).toMatchObject({ pattern: null })
  })

  it('FS-01: reads no concepts for the search, which answers with data', async () => {
    const fetchMock = me({ user })
    vi.stubGlobal('fetch', fetchMock)

    const { next, locals } = await run('/sok.json?q=team', 'payload-token=abc')

    expect(next).toHaveBeenCalled()
    expect(locals.user).toEqual(user)
    expect(locals.concepts).toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('answers the search with 401 rather than a redirect its script cannot follow', async () => {
    vi.stubGlobal('fetch', me({ user: null }))

    const { response, next } = await run('/sok.json?q=team')

    expect(next).not.toHaveBeenCalled()
    expect(response.status).toBe(401)
  })

  it('NF-02: forgets a logout once the user is logged in again, so silent login works next time', async () => {
    vi.stubGlobal('fetch', me({ user }))

    const { cookies } = await run('/folk', 'payload-token=abc; ilag-utlogget=1')

    expect(cookies.delete).toHaveBeenCalledWith('ilag-utlogget', { path: '/' })
  })

  it('leaves the cookies alone when there is no logout to forget', async () => {
    vi.stubGlobal('fetch', me({ user }))

    const { cookies } = await run('/folk', 'payload-token=abc')

    expect(cookies.delete).not.toHaveBeenCalled()
  })

  it('turns away a session the CMS no longer accepts', async () => {
    vi.stubGlobal('fetch', me({ user: null }))

    const { response, next } = await run('/', 'payload-token=expired')

    expect(next).not.toHaveBeenCalled()
    expect(response.headers.get('Location')).toBe('/logg-inn?redirect=%2F')
  })

  // How a <link rel="prefetch"> and Safari's fetch() instead of it look here.
  const preloads: Record<string, string>[] = [{ 'Sec-Purpose': 'prefetch' }, { 'Sec-Fetch-Dest': 'empty' }]

  it('lets the browser keep a preloaded page for a moment, but not one opened with a click', async () => {
    vi.stubGlobal('fetch', me({ user }))

    for (const headers of preloads) {
      const { response } = await run('/folk', 'payload-token=abc', headers)
      expect(response.headers.get('Cache-Control')).toBe('private, max-age=30')
    }
    const { response } = await run('/folk', 'payload-token=abc', { 'Sec-Fetch-Dest': 'document' })
    expect(response.headers.get('Cache-Control')).toBeNull()
  })

  it('NF-02: does not send a preload without a session on to the login', async () => {
    vi.stubGlobal('fetch', me({ user: null }))

    for (const headers of preloads) {
      const { response } = await run('/folk', 'payload-token=expired', headers)
      expect(response.status).toBe(401)
      expect(response.headers.get('Cache-Control')).toBe('no-store')
    }
  })

  it('lets nobody in when the CMS is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 502 })))

    const { response, next } = await run('/', 'payload-token=abc')

    expect(next).not.toHaveBeenCalled()
    expect(response.status).toBe(503)
  })

  it('leaves the login pages open, including the break-glass one (ADR-0017)', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    for (const path of ['/logg-inn', '/logg-inn/reserve']) {
      const { next } = await run(path)
      expect(next, path).toHaveBeenCalledOnce()
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('leaves the health check open, and nothing that looks like it', async () => {
    vi.stubGlobal('fetch', me({ user: null }))

    expect((await run('/health')).next).toHaveBeenCalledOnce()
    expect((await run('/health/')).next).toHaveBeenCalledOnce()
    expect((await run('/healthy')).response.status).toBe(302)
    expect((await run('/health/folk')).response.status).toBe(302)
  })
})
