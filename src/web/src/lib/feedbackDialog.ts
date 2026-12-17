/**
 * Sends the form in a feedback dialog without leaving the page, so the thanks
 * shows in the dialog (TB-01, TB-07). On any failure the form is posted as
 * usual: the page it posts to then shows the error with what was filled in.
 * Without this script, the post reloads the page and the footer thanks the
 * visitor instead. The form is in `data-step="form"` and the thanks in
 * FeedbackThanks.
 */
export function sendInDialog(dialog: HTMLDialogElement | null) {
  const form = dialog?.querySelector('form')
  if (!dialog || !form) return
  const step = (name: string) => dialog.querySelector<HTMLElement>(`[data-step="${name}"]`)!

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    let sent = false
    try {
      // The page redirects only when the feedback was saved.
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), redirect: 'manual' })
      sent = res.type === 'opaqueredirect'
    } catch {
      // Sent as usual below.
    }
    if (!sent) return form.submit()
    form.reset()
    step('form').hidden = true
    step('thanks').hidden = false
    step('thanks').querySelector('button')!.focus()
  })

  // Ready for another report the next time it opens.
  dialog.addEventListener('close', () => {
    step('form').hidden = false
    step('thanks').hidden = true
  })
}
