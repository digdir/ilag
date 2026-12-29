import { Window } from 'happy-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { preloadLinks } from '../src/lib/preload'

const ORIGIN = 'https://ilag.example'

const setup = (html: string) => {
  const window = new Window({ url: `${ORIGIN}/` })
  window.document.body.innerHTML = html
  const prefetch = vi.fn()
  preloadLinks(prefetch, window.document as unknown as Document, { origin: ORIGIN })
  const over = (selector: string, type = 'pointerover') =>
    window.document.querySelector(selector)!.dispatchEvent(new window.Event(type, { bubbles: true }))
  return { prefetch, over }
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

  it.each([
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
