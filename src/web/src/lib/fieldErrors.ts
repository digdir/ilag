// Error messages under form fields, shown when the visitor sends the form
// rather than disabling the button. See FieldError.astro.

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

export const MESSAGE = '[data-field-error]'

/** The fields a message is about: the input in its ds-field, or all inputs in its fieldset. */
export const fieldsOf = (message: HTMLElement): Control[] => {
  const parent = message.parentElement
  if (!parent) return []
  return [...parent.querySelectorAll<Control>('input, textarea, select')].filter(
    (el) => el.type !== 'hidden' && !el.hidden,
  )
}

/** What is wrong with the fields, as the message to show, or null when nothing is. */
export const problem = (message: HTMLElement): string | null => {
  const fields = fieldsOf(message)
  const choices = fields.filter((el) => el.type === 'radio' || el.type === 'checkbox')
  // Spaces alone count as empty, as on the server.
  const empty =
    choices.length > 0
      ? choices.some((el) => el.required) && !choices.some((el) => (el as HTMLInputElement).checked)
      : fields.some((el) => el.required && !el.value.trim())
  if (empty) return message.dataset.missing ?? message.textContent
  // A group of choices is only ever missing; each box is required until one is chosen.
  if (!choices.length && fields.some((el) => !el.checkValidity())) return message.dataset.invalid ?? message.textContent
  return null
}

const show = (message: HTMLElement, text: string | null) => {
  if (text) message.textContent = text
  message.hidden = !text
}

/** The field to put focus on: the checked choice in a group, or else the first. */
const focusTarget = (message: HTMLElement) => {
  const fields = fieldsOf(message)
  return fields.find((el) => (el as HTMLInputElement).checked) ?? fields[0]
}

/** Shows the message for every field that is wrong, and returns the first such field. */
export const validate = (form: HTMLFormElement): Control | undefined => {
  let first: Control | undefined
  for (const message of form.querySelectorAll<HTMLElement>(MESSAGE)) {
    const text = problem(message)
    show(message, text)
    if (text) first ??= focusTarget(message)
  }
  return first
}

/**
 * Takes over from the browser's own messages: on sending, shows ours and
 * moves focus to the first wrong field. A message goes away as soon as its
 * field is right, but no new one shows while the visitor types.
 */
export const watchForm = (form: HTMLFormElement) => {
  form.noValidate = true
  // In the capture phase, to stop the form's other submit handlers.
  form.addEventListener(
    'submit',
    (event) => {
      const field = validate(form)
      if (!field) return
      event.preventDefault()
      event.stopImmediatePropagation()
      field.focus()
    },
    { capture: true },
  )
  const recheck = (event: Event) => {
    const message = (event.target as Element).closest('ds-field, fieldset')?.querySelector<HTMLElement>(`:scope > ${MESSAGE}`)
    if (message && !message.hidden && !problem(message)) show(message, null)
  }
  form.addEventListener('input', recheck)
  form.addEventListener('change', recheck)

  // A message the server rendered: start on its field.
  const shown = form.querySelector<HTMLElement>(`${MESSAGE}:not([hidden])`)
  const field = shown && focusTarget(shown)
  if (field && (field.checkVisibility?.() ?? true)) field.focus()
}
