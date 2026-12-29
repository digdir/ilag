import { Window } from 'happy-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { showOpening } from '../src/lib/opening'

const ORIGIN = 'https://ilag.example'

describe('showing that a page is opening', () => {
  const window = new Window({ url: `${ORIGIN}/` })
  beforeEach(() => void vi.stubGlobal('window', window))
  afterEach(() => void vi.unstubAllGlobals())

  const setup = () => {
    window.document.body.innerHTML = '<a href="/folk"><span>Folk</span></a>'
    const root = window.document.documentElement as unknown as HTMLElement
    const link = root.querySelector('a')!
    const nav = new EventTarget()
    showOpening(root, nav, { origin: ORIGIN })
    const stop = new AbortController()
    const navigate = (path: string, more: object = {}) =>
      nav.dispatchEvent(
        Object.assign(new Event('navigate'), {
          destination: { url: new URL(path, ORIGIN).href, sameDocument: false },
          downloadRequest: null,
          signal: stop.signal,
          sourceElement: link,
          ...more,
        }),
      )
    const shown = () => [root.hasAttribute('data-opening'), link.hasAttribute('data-opening')]
    return { navigate, stop, shown }
  }

  it('marks the page and the link that was clicked', () => {
    const { navigate, shown } = setup()
    navigate('/folk')
    expect(shown()).toEqual([true, true])
  })

  it('marks the page when the browser does not tell which link it was', () => {
    const { navigate, shown } = setup()
    navigate('/folk', { sourceElement: undefined })
    expect(shown()).toEqual([true, false])
  })

  it('stops when the visitor stops the page', () => {
    const { navigate, stop, shown } = setup()
    navigate('/folk')
    stop.abort()
    expect(shown()).toEqual([false, false])
  })

  it('stops after a while when the browser does not tell that the page was stopped', () => {
    vi.useFakeTimers()
    const { navigate, shown } = setup()
    navigate('/folk')
    vi.advanceTimersByTime(10_000)
    vi.useRealTimers()
    expect(shown()).toEqual([false, false])
  })

  it('stops when the visitor comes back to a page the browser kept', () => {
    const { navigate, shown } = setup()
    navigate('/folk')
    window.dispatchEvent(Object.assign(new window.Event('pageshow'), { persisted: true }))
    expect(shown()).toEqual([false, false])
  })

  it.each([
    ['a place on the same page', '/#innhold', { destination: { url: `${ORIGIN}/#innhold`, sameDocument: true } }],
    ['a download', '/folk', { downloadRequest: '' }],
    ['a file', '/api/media/file/mandat.pdf', {}],
    ['another site', 'https://www.digdir.no/', {}],
  ])('shows nothing for %s', (_, path, more) => {
    const { navigate, shown } = setup()
    navigate(path, more)
    expect(shown()).toEqual([false, false])
  })
})
