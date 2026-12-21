import { FEEDBACK_SENT } from './feedback'

/**
 * Sends the form in a feedback dialog without leaving the page, so the thanks
 * shows in the dialog (TB-01, TB-07). When sending fails, the dialog stays open
 * with what was filled in and says why. Without this script, the post reloads
 * the page and the footer thanks the visitor instead. The form and
 * FeedbackFailed are in `data-step="form"`, and the thanks in FeedbackThanks.
 */
export function sendInDialog(dialog: HTMLDialogElement | null) {
  const form = dialog?.querySelector('form')
  if (!dialog || !form) return
  const step = (name: string) => dialog.querySelector<HTMLElement>(`[data-step="${name}"]`)!
  const failed = dialog.querySelector<HTMLElement>('[data-failed]')!

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    failed.hidden = true
    const error = await send(form)
    if (error) {
      failed.querySelector('p')!.textContent = error
      failed.hidden = false
      failed.scrollIntoView({ block: 'nearest' })
      return
    }
    form.reset()
    step('form').hidden = true
    step('thanks').hidden = false
    step('thanks').querySelector('button')!.focus()
  })

  // Ready for another report the next time it opens.
  dialog.addEventListener('close', () => {
    failed.hidden = true
    step('form').hidden = false
    step('thanks').hidden = true
  })
}

/** Posts the form. Returns what went wrong, or null when it was sent. */
async function send(form: HTMLFormElement): Promise<string | null> {
  const fallback = 'Meldingen ble ikke sendt. Prøv igjen om litt.'
  try {
    const res = await fetch(form.action, { method: 'POST', body: new FormData(form) })
    // Only a saved report leads here; a logged-out visitor is sent to the login page.
    if (new URL(res.url).search === `?${FEEDBACK_SENT}`) return null
    // The page it posts to says what was wrong, at the top or under a field.
    const page = new DOMParser().parseFromString(await res.text(), 'text/html')
    return page.querySelector('[role="alert"], [data-field-error]:not([hidden])')?.textContent.trim() || fallback
  } catch {
    return fallback
  }
}
