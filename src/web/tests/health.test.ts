import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The result is kept in the module, so every test loads it anew.
const load = async () => {
  vi.resetModules()
  const { GET } = await import('../src/pages/health')
  return async () => (await GET({} as never)) as Response
}

describe('/health', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('is healthy when the CMS is', async () => {
    const fetchMock = vi.fn(async (..._args: unknown[]) => Response.json({ status: 'ok' }))
    vi.stubGlobal('fetch', fetchMock)
    const health = await load()

    const response = await health()

    expect(fetchMock.mock.calls[0]![0]).toBe('http://localhost:3000/api/health')
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    const duration = expect.stringMatching(/^00:00:\d\d\.\d{7}$/)
    expect(await response.json()).toEqual({
      status: 'Healthy',
      totalDuration: duration,
      entries: { cms: { status: 'Healthy', duration, tags: ['dependencies', 'critical'] } },
    })
  })

  it('is unhealthy when the CMS answers with an error, without saying why', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('secret detail', { status: 500 })))
    const health = await load()

    const response = await health()
    const body = await response.text()

    expect(response.status).toBe(503)
    expect(JSON.parse(body)).toMatchObject({
      status: 'Unhealthy',
      entries: { cms: { status: 'Unhealthy' } },
    })
    expect(body).not.toMatch(/secret|500|localhost/)
  })

  it('is unhealthy when the CMS takes too long', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort())
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        init.signal!.throwIfAborted()
        return Response.json({ status: 'ok' })
      }),
    )
    const health = await load()

    expect((await health()).status).toBe(503)
    expect(timeout).toHaveBeenCalledWith(3000)
    timeout.mockRestore()
  })

  it('asks the CMS once for many requests, and again after 15 seconds', async () => {
    const fetchMock = vi.fn(async () => Response.json({ status: 'ok' }))
    vi.stubGlobal('fetch', fetchMock)
    const health = await load()

    await Promise.all([health(), health(), health()])
    vi.advanceTimersByTime(14_999)
    await health()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fetchMock.mockResolvedValue(new Response(null, { status: 503 }))
    vi.advanceTimersByTime(1)
    expect((await health()).status).toBe(503)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
