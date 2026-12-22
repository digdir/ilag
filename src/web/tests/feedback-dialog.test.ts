import { Window } from 'happy-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { sendInDialog } from '../src/lib/feedbackDialog'

// Sending from the dialogs «Gi tilbakemelding» and «Meld fra om nytt team» (TB-01, TB-07).

const origin = 'http://localhost:4321'
const FAILED = 'Meldingen ble ikke sendt. Prøv igjen om litt.'

describe('sendInDialog', () => {
  let dialog: HTMLDialogElement
  let window: Window
  const field = () => dialog.querySelector('input')!
  const hidden = (selector: string) => dialog.querySelector<HTMLElement>(selector)!.hidden

  /** Sends the form, and the page it ends up on answers with `html`. */
  const submit = async (path: string, html = '') => {
    vi.stubGlobal('fetch', async () => ({ url: origin + path, text: async () => html }))
    dialog.querySelector('form')!.dispatchEvent(new window.Event('submit', { cancelable: true }) as unknown as Event)
    await vi.waitFor(() => expect(hidden('[data-failed]') && hidden('[data-step="thanks"]')).toBe(false))
  }

  beforeEach(() => {
    window = new Window({ url: origin })
    window.document.body.innerHTML = `<dialog>
      <div data-step="form">
        <form action="/send"><input name="name"></form>
        <div data-failed hidden><p></p></div>
      </div>
      <div data-step="thanks" hidden><button>Lukk</button></div>
    </dialog>`
    dialog = window.document.querySelector('dialog') as unknown as HTMLDialogElement
    vi.stubGlobal('FormData', window.FormData)
    vi.stubGlobal('DOMParser', window.DOMParser)
    sendInDialog(dialog)
    field().value = 'Team Datadeling'
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('thanks for a report that was saved, and empties the form', async () => {
    await submit('/organisering/team?tilbakemelding=sendt')

    expect(hidden('[data-step="form"]')).toBe(true)
    expect(hidden('[data-failed]')).toBe(true)
    expect(field().value).toBe('')
  })

  it.each([
    ['the error from the page', '/send', '<div role="alert"><p>Skriv navnet på teamet.</p></div>', 'Skriv navnet på teamet.'],
    [
      'the error under a field',
      '/send',
      '<p data-field-error hidden></p><p data-field-error>Beskriv kort hva som er feil.</p>',
      'Beskriv kort hva som er feil.',
    ],
    ['that it failed when the page gives no reason', '/send', 'Bad gateway', FAILED],
    ['that it failed when the visitor is logged out', '/logg-inn?redirect=%2Fsend', '<h1>Logg inn</h1>', FAILED],
  ])('shows %s, and keeps what was filled in', async (_, path, html, message) => {
    await submit(path, html)

    expect(dialog.querySelector('[data-failed]')!.textContent).toBe(message)
    expect(hidden('[data-step="thanks"]')).toBe(true)
    expect(field().value).toBe('Team Datadeling')
  })
})
