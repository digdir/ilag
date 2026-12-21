import { Window } from 'happy-dom'
import { describe, expect, it } from 'vitest'

import { chooseOnEnter } from '../src/lib/chips'

const setup = () => {
  const window = new Window()
  const { document } = window
  document.body.innerHTML = `
    <form>
      <label class="ds-chip"><input type="checkbox" name="g" value="a" /> A</label>
      <label class="ds-chip"><input type="radio" name="r" value="b" /> B</label>
      <input type="text" name="t" />
    </form>`
  document.addEventListener('keydown', (event) => chooseOnEnter(event as unknown as KeyboardEvent))
  let sent = 0
  document.querySelector('form')!.addEventListener('submit', (event) => {
    event.preventDefault()
    sent++
  })
  const press = (selector: string, key = 'Enter') => {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    document.querySelector(selector)!.dispatchEvent(event)
    return event
  }
  const input = (selector: string) => document.querySelector(selector) as unknown as HTMLInputElement
  return { press, input, sent: () => sent }
}

describe('chips', () => {
  it('chooses a checkbox chip on Enter, and Enter again takes it away, without sending the form', () => {
    const { press, input, sent } = setup()

    expect(press('[value=a]').defaultPrevented).toBe(true)
    expect(input('[value=a]').checked).toBe(true)
    press('[value=a]')
    expect(input('[value=a]').checked).toBe(false)
    expect(sent()).toBe(0)
  })

  it('chooses a radio chip on Enter', () => {
    const { press, input } = setup()

    press('[value=b]')

    expect(input('[value=b]').checked).toBe(true)
  })

  it('leaves Enter alone in other fields and other keys on chips', () => {
    const { press, input } = setup()

    expect(press('[name=t]').defaultPrevented).toBe(false)
    expect(press('[value=a]', 'ArrowRight').defaultPrevented).toBe(false)
    expect(input('[value=a]').checked).toBe(false)
  })
})
