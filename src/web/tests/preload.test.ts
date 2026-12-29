import { Window } from 'happy-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PRELOAD_MAX_AGE, preloadLinks } from '../src/lib/preload'

const ORIGIN = 'https://ilag.example'

const setup = (html: string) => {
  const window = new Window({ url: `${ORIGIN}/` })
  window.document.body.innerHTML = html
  const prefetch = vi.fn()
  preloadLinks(prefetch, window.document as unknown as Document, { origin: ORIGIN, pathname: '/', search: '' })
  const over = (selector: string, type = 'pointerover') =>
    window.document.querySelector(selector)!.dispatchEvent(new window.Event(type, { bubbles: true }))
  const press = (selector: string, init: { pointerType: string; button?: number }) =>
    window.document.querySelector(selector)!.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, button: 0, ...init }))
  return { prefetch, over, press }
}

describe('preloading links', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it.each(['pointerover', 'focusin'])('fetches a page when %s rests on a link to it', (type) => {
    const { prefetch, over } = setup('<a href="/folk/7"><span>Kari</span></a>')

    over('span', type)
    expect(prefetch).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100)

    expect(prefetch).toHaveBeenCalledExactlyOnceWith(`${ORIGIN}/folk/7`)
  })

  it('fetches nothing when the pointer only passes over', () => {
    const { prefetch, over } = setup('<a href="/folk">Folk</a><p>Tekst</p>')

    over('a')
    vi.advanceTimersByTime(40)
    over('p')
    vi.advanceTimersByTime(100)

    expect(prefetch).not.toHaveBeenCalled()
  })

  const card = '<div data-clickdelegatefor="kort"><a id="kort" href="/folk/7">Kari</a><p>Leder</p><button>Mer</button></div>'

  it('fetches the page of a card when the pointer rests anywhere on it', () => {
    const { prefetch, over } = setup(card)

    over('p')
    vi.advanceTimersByTime(100)

    expect(prefetch).toHaveBeenCalledExactlyOnceWith(`${ORIGIN}/folk/7`)
  })

  it('fetches nothing for a button on a card, which a click does not pass on', () => {
    const { prefetch, over } = setup(card)

    over('button')
    vi.advanceTimersByTime(100)

    expect(prefetch).not.toHaveBeenCalled()
  })

  it('fetches at once when a mouse button goes down, but only once', () => {
    const { prefetch, over, press } = setup(card)

    over('p')
    press('p', { pointerType: 'mouse' })
    expect(prefetch).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(100)

    expect(prefetch).toHaveBeenCalledOnce()
  })

  it.each([{ pointerType: 'touch' }, { pointerType: 'mouse', button: 2 }])('does not fetch at once for %o', (init) => {
    const { prefetch, press } = setup(card)

    press('p', init)

    expect(prefetch).not.toHaveBeenCalled()
  })

  it('fetches nothing when a finger scrolls', () => {
    const { prefetch, over } = setup(card)

    over('p')
    over('p', 'pointercancel')
    vi.advanceTimersByTime(100)

    expect(prefetch).not.toHaveBeenCalled()
  })

  it('fetches a page again only when the first is too old to use', () => {
    const { prefetch, over } = setup('<a href="/folk">Folk</a><p>Tekst</p>')
    const restAgain = () => {
      over('p')
      over('a')
      vi.advanceTimersByTime(100)
    }

    restAgain()
    restAgain()
    expect(prefetch).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(PRELOAD_MAX_AGE * 1000)
    restAgain()

    expect(prefetch).toHaveBeenCalledTimes(2)
  })

  it.each([
    '/#innhold',
    '/admin',
    '/api/brukere/oauth/entra/login?redirect=%2F',
    '/api/media/file/mandat.pdf',
    '/logg-inn',
    'https://www.digdir.no/',
    'mailto:drift@digdir.no',
  ])('leaves %s alone', (href) => {
    const { prefetch, over } = setup(`<a href="${href}">Lenke</a>`)

    over('a')
    vi.advanceTimersByTime(100)

    expect(prefetch).not.toHaveBeenCalled()
  })
})
