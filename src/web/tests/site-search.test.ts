import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { searchAsYouType } from '../src/lib/siteSearch'
import { json } from './teams'

// Searching as you type, shared by the header, the palette and the person picker (FS-01, FS-09, TB-07).

const kari = { id: 4, title: 'Kari Nordmann', subtitle: 'Rådgiver', kindLabel: 'Person', url: '/folk/4' }

describe('searchAsYouType', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  const show = vi.fn()
  const states = () => show.mock.calls.map(([state]) => state)

  beforeEach(() => {
    vi.useFakeTimers()
    fetchMock = vi.fn(async () => json([kari]))
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    show.mockReset()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('shows the hits and resolves to them', async () => {
    const hits = searchAsYouType(show).search(' kari ')
    await vi.runAllTimersAsync()

    expect(await hits).toEqual([kari])
    expect(show.mock.calls).toEqual([['searching', []], ['found', [kari]]])
    expect(fetchMock.mock.calls[0][0]).toBe('/sok.json?q=kari')
  })

  it('asks for one type of hit', async () => {
    searchAsYouType(show, 'personer').search('kari')
    await vi.runAllTimersAsync()

    expect(fetchMock.mock.calls[0][0]).toBe('/sok.json?q=kari&type=personer')
  })

  it('sends one search for what is typed without a pause', async () => {
    const { search } = searchAsYouType(show)
    for (const text of ['ka', 'kar', 'kari']) search(text)
    await vi.runAllTimersAsync()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('/sok.json?q=kari')
  })

  it.each([
    ['', 'empty'],
    ['k', 'short'],
  ])('sends no search for «%s»', async (text, state) => {
    expect(await searchAsYouType(show).search(text)).toEqual([])
    await vi.runAllTimersAsync()

    expect(states()).toEqual([state])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['nothing matches', () => json([]), 'none'],
    ['the search fails', () => json({}, 500), 'failed'],
  ])('says so when %s', async (_, answer, state) => {
    fetchMock.mockImplementation(async () => answer())
    searchAsYouType(show).search('kari')
    await vi.runAllTimersAsync()

    expect(states()).toEqual(['searching', state])
  })

  it('shows nothing from a search that was stopped while it was answering', async () => {
    fetchMock.mockImplementation(
      (_url: string, { signal }: RequestInit) =>
        new Promise((_, reject) => signal!.addEventListener('abort', () => reject(signal!.reason))),
    )
    const { search, stop } = searchAsYouType(show)
    search('kari')
    await vi.advanceTimersByTimeAsync(1000)
    stop()
    await vi.runAllTimersAsync()

    expect(states()).toEqual(['searching'])
  })
})
