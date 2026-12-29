import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import LoggUt from '../src/pages/logg-ut.astro'

const render = async (init?: RequestInit) => {
  const container = await AstroContainer.create()
  return container.renderToResponse(LoggUt, {
    request: new Request('http://localhost:4321/logg-ut', init),
  })
}

describe('logout page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ends the session and stays logged out, rather than logging in again with Entra ID (NF-02)', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json({}, { headers: { 'Set-Cookie': 'payload-token=; Path=/; Max-Age=0' } }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await render({ method: 'POST', headers: { cookie: 'payload-token=abc' } })

    expect(fetchMock.mock.calls[0]![0]).toBe('http://localhost:3000/api/brukere/logout')
    expect(res.status).toBe(303)
    expect(res.headers.get('Location')).toBe('/logg-inn')
    // Pages preloaded for this user are gone for the next.
    expect(res.headers.get('Clear-Site-Data')).toBe('"cache"')
    const cookies = res.headers.getSetCookie()
    expect(cookies).toContain('payload-token=; Path=/; Max-Age=0')
    // Until the browser closes, or the next login.
    expect(cookies).toContain('ilag-utlogget=1; Path=/; HttpOnly; SameSite=Lax')
  })

  it('only logs out on a form post', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const res = await render()

    expect(res.status).toBe(302)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
